/**
 * 时空剧场 Service Worker — 轻量运行与离线降级（总 PRD MOD-OPS-03 P1「Service Worker 缓存」）
 *
 * 策略：
 *  - 核心外壳（首页、样式、注册表、工具脚本、vendor）安装时预缓存（单项失败不阻塞安装）；
 *  - 页面导航：网络优先，失败回退缓存（弱网/断网时核心页面仍可打开）；
 *  - 同源静态资源（css/js/图片）：Stale-While-Revalidate，图片运行时缓存上限 80 条；
 *  - 不缓存：/api/（数据必须实时）、audio/ 与 music/（体积过大，按剧本播放时由浏览器自行加载）、
 *    fonts/ 与在线字体（保持原有网络行为）。
 */
var SW_VERSION = 'tt-sw-v2';
var SHELL_CACHE = SW_VERSION + '-shell';
var ASSET_CACHE = SW_VERSION + '-assets';
var IMAGE_CACHE = SW_VERSION + '-images';
var IMAGE_LIMIT = 80;
var TEACHER_CACHE = SW_VERSION + '-teacher';
var TEACHER_PAGE = new URL('teacher-guide.html', self.registration.scope);
var TEACHER_RESOURCES = [
    'script-registry.js', 'assets/css/mvp.css',
    'assets/js/api-client.js', 'assets/js/identity-client.js',
    'assets/js/event-client.js', 'assets/js/privacy-consent.js',
    'assets/js/teaching-rules.js', 'assets/js/ai-teaching-assistant.js',
    'data/teaching_metadata.json', 'data/rule_templates.json'
].map(function (path) { return new URL(path, self.registration.scope).href; });

var teacherPreparation = null;
async function hasTeacherGuidePack(cache) {
    var entries = await Promise.all([TEACHER_PAGE.href].concat(TEACHER_RESOURCES).map(function (url) {
        return cache.match(url);
    }));
    return entries.every(function (response) { return response && response.ok; });
}
function prepareTeacherGuide() {
    if (teacherPreparation) return teacherPreparation;
    teacherPreparation = caches.open(TEACHER_CACHE).then(async function (cache) {
        if (await hasTeacherGuidePack(cache)) return;
        // addAll commits the guide and its rule data as a set, or leaves no partial set.
        return cache.addAll([TEACHER_PAGE.href].concat(TEACHER_RESOURCES).map(function (url) {
            return new Request(url, { cache: 'reload' });
        }));
    }).catch(function (error) {
        console.warn('[SW] 离线导学包未准备好：', error && error.message);
    }).finally(function () { teacherPreparation = null; });
    return teacherPreparation;
}

async function teacherNetworkFirst(request, isGuidePage, online) {
    try {
        return await online;
    } catch (error) {
        var cache = await caches.open(TEACHER_CACHE);
        var cached = await cache.match(request, { ignoreSearch: isGuidePage });
        if (cached && (!isGuidePage || await hasTeacherGuidePack(cache))) return cached;
        if (isGuidePage) return new Response('离线导学卡尚未准备好。请联网打开一次教师导学页，再试离线使用。', {
            status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
        throw error;
    }
}

// 预缓存清单：核心页面外壳。dist/output.css 为构建产物，缺失时由运行时缓存兜底。
var PRECACHE_URLS = [
    '/',
    '/index.html',
    '/script-select.html',
    '/mvp.css',
    '/script-registry.js',
    '/data-store.js',
    '/assets/js/event-client.js',
    '/assets/js/light-mode.js',
    '/vendor/d3.v7.min.js',
    '/favicon.svg'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(SHELL_CACHE).then(function (cache) {
            // 单项捕获失败：某个资源缺失不应导致整个 SW 安装失败
            return Promise.all(PRECACHE_URLS.map(function (url) {
                return cache.add(new Request(url, { cache: 'reload' })).catch(function (error) {
                    console.warn('[SW] 预缓存跳过：', url, error && error.message);
                });
            }));
        }).then(prepareTeacherGuide).then(function () {
            return self.skipWaiting();
        })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (key) {
                if (/^tt-sw-v\d+-(shell|assets|images|teacher)$/.test(key) && !key.startsWith(SW_VERSION + '-')) return caches.delete(key);
            }));
        }).then(function () {
            return self.clients.claim();
        })
    );
});

function isSkipped(url) {
    return url.pathname.startsWith('/api/') ||
        url.pathname.startsWith('/audio/') ||
        url.pathname.startsWith('/music/') ||
        url.pathname.startsWith('/fonts/');
}

function isImage(request) {
    return request.destination === 'image' || /\.(png|jpe?g|gif|webp|svg|ico)$/i.test(new URL(request.url).pathname);
}

async function trimCache(cacheName, limit) {
    var cache = await caches.open(cacheName);
    var keys = await cache.keys();
    if (keys.length <= limit) return;
    for (var i = 0; i < keys.length - limit; i++) {
        await cache.delete(keys[i]);
    }
}

async function staleWhileRevalidate(request, cacheName) {
    var cache = await caches.open(cacheName);
    var cached = await cache.match(request);
    var fetchPromise = fetch(request).then(function (response) {
        if (response && response.ok) cache.put(request, response.clone());
        return response;
    }).catch(function () {
        return cached;
    });
    return cached || fetchPromise;
}

async function networkFirst(request, cacheName) {
    var cache = await caches.open(cacheName);
    try {
        var response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
    } catch (error) {
        var cached = await cache.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
            var shell = await cache.match('/index.html');
            if (shell) return shell;
        }
        throw error;
    }
}

self.addEventListener('fetch', function (event) {
    var request = event.request;
    if (request.method !== 'GET') return;

    var url = new URL(request.url);
    if (url.origin !== self.location.origin) return; // 在线字体等跨域请求不拦截
    if (isSkipped(url)) return;

    var isGuidePage = request.mode === 'navigate' && url.pathname === TEACHER_PAGE.pathname;
    var isGuideAsset = TEACHER_RESOURCES.includes(url.href) &&
        request.referrer && new URL(request.referrer).pathname === TEACHER_PAGE.pathname;
    if (isGuidePage || isGuideAsset) {
        var online = fetch(request);
        if (isGuidePage) event.waitUntil(online.then(function (response) {
            if (response.ok) return prepareTeacherGuide();
        }).catch(function () {}));
        event.respondWith(teacherNetworkFirst(request, isGuidePage, online));
        return;
    }

    if (request.mode === 'navigate') {
        event.respondWith(networkFirst(request, SHELL_CACHE));
        return;
    }

    if (isImage(request)) {
        event.respondWith((async function () {
            var cache = await caches.open(IMAGE_CACHE);
            var cached = await cache.match(request);
            var fetchPromise = fetch(request).then(function (response) {
                if (response && response.ok) {
                    cache.put(request, response.clone());
                    trimCache(IMAGE_CACHE, IMAGE_LIMIT);
                }
                return response;
            }).catch(function () {
                return cached;
            });
            return cached || fetchPromise;
        })());
        return;
    }

    event.respondWith(staleWhileRevalidate(request, ASSET_CACHE));
});
