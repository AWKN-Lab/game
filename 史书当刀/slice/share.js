/**
 * 切片里的真实宿主：能存能分享能回传，不是假替身。
 * - 存图：优先 Web Share（可带文件），退回 <a download>；
 * - 分享：navigator.share，退回复制文案；
 * - 埋点：POST 到本地收集器（tools/collector.mjs），失败不挡出图。
 * 抖音端接 tt.* 时只需换这一层，改动不入规则。
 */
export const COLLECTOR = 'http://127.0.0.1:5178/evt';

/**
 * 端上有 tt 就用抖音宿主（写用户目录 → 存相册 → 分享卡片），没有就退浏览器宿主。
 * 判断条件只看 tt.saveImageToPhotosAlbum 是否存在，别按 UA 猜。
 */
export async function createHost(fileBase = '朔北战纪') {
  const tt = globalThis.tt;
  if (tt && typeof tt.saveImageToPhotosAlbum === 'function') {
    const { createTtHost } = await import('../dist/platform/tt-host.js');
    return createTtHost(tt, { fileName: `${fileBase}.png` });
  }
  return createBrowserHost(fileBase);
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function createBrowserHost(fileBase = '朔北战纪', { preferShare = true } = {}) {
  return {
    async saveImageToAlbum(png) {
      const blob = new Blob([png], { type: 'image/png' });
      try {
        if (preferShare && navigator.canShare && navigator.canShare({ files: [new File([blob], 'archive.png', { type: 'image/png' })] })) {
          await navigator.share({ files: [new File([blob], 'archive.png', { type: 'image/png' })] });
          return 'ok';
        }
        download(blob, `${fileBase}.png`);
        return 'ok';
      } catch (err) {
        if (err && err.name === 'AbortError') return 'denied';
        return 'fail';
      }
    },
    async shareAppMessage({ title, desc, image }) {
      const blob = new Blob([image], { type: 'image/png' });
      try {
        if (navigator.share) {
          await navigator.share({ title, text: desc });
          return 'ok';
        }
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(`${title}\n${desc}`);
          return 'cancel';
        }
        return 'cancel';
      } catch (err) {
        if (err && err.name === 'AbortError') return 'cancel';
        return 'cancel';
      }
    },
    track(event, props) {
      const body = JSON.stringify({ event, props, at: Date.now() });
      try {
        fetch(COLLECTOR, { method: 'POST', body, keepalive: true }).catch(() => {});
      } catch {
        /* 收集器没开就算了，别让埋点拖住出图 */
      }
    },
  };
}
