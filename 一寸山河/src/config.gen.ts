// 本文件由 tools/embed_config.js 从 Config/game_config.v0.1.json 生成，勿手改。
namespace L1 {
  export const CONFIG: GameConfig = {
    "meta": {
      "game": "一寸山河·百日",
      "chapter": "1898 戊戌",
      "version": "0.1",
      "engine": "Cocos Creator 3.8.8",
      "design_doc": "Docs/GDD-一寸山河-百日.md",
      "note": "数值由 tools/validate_config.py 复算，勿手改曲线控制点"
    },
    "session": {
      "main_round_sec": 480,
      "tutorial_round_sec": 180,
      "screen": [
        750,
        1334
      ],
      "fps_target": 60,
      "drawcall_budget": 12,
      "frame_budget_ms": 16.6,
      "onscreen_cap": {
        "mid": 180,
        "low": 120,
        "low_cap_from_sec": 330
      }
    },
    "curves": {
      "hp_base": 40,
      "hp_growth": 1.15,
      "n_points": [
        [
          0,
          25
        ],
        [
          120,
          60
        ],
        [
          240,
          110
        ],
        [
          360,
          160
        ],
        [
          480,
          180
        ]
      ],
      "ttk_points": [
        [
          0,
          0.6
        ],
        [
          120,
          1
        ],
        [
          240,
          1.6
        ],
        [
          360,
          2.1
        ],
        [
          480,
          2.4
        ]
      ],
      "xp_per_kill": 0.08,
      "level_threshold_base": 25,
      "level_threshold_growth": 1.1
    },
    "waves": [
      {
        "t": 30,
        "n": 34,
        "hp": 43,
        "ttk": 0.7,
        "kps": 48.2,
        "dps_req": 2068,
        "event": null
      },
      {
        "t": 60,
        "n": 42,
        "hp": 46,
        "ttk": 0.8,
        "kps": 53.1,
        "dps_req": 2444,
        "event": null
      },
      {
        "t": 90,
        "n": 51,
        "hp": 49,
        "ttk": 0.9,
        "kps": 56.9,
        "dps_req": 2809,
        "event": null
      },
      {
        "t": 120,
        "n": 60,
        "hp": 53,
        "ttk": 1,
        "kps": 60,
        "dps_req": 3174,
        "event": "裁官潮"
      },
      {
        "t": 150,
        "n": 72,
        "hp": 57,
        "ttk": 1.15,
        "kps": 63,
        "dps_req": 3576,
        "event": null
      },
      {
        "t": 180,
        "n": 85,
        "hp": 61,
        "ttk": 1.3,
        "kps": 65.4,
        "dps_req": 3978,
        "event": null
      },
      {
        "t": 210,
        "n": 98,
        "hp": 65,
        "ttk": 1.45,
        "kps": 67.2,
        "dps_req": 4387,
        "event": null
      },
      {
        "t": 240,
        "n": 110,
        "hp": 70,
        "ttk": 1.6,
        "kps": 68.8,
        "dps_req": 4810,
        "event": "庙产兴学"
      },
      {
        "t": 270,
        "n": 122,
        "hp": 75,
        "ttk": 1.73,
        "kps": 71,
        "dps_req": 5328,
        "event": null
      },
      {
        "t": 300,
        "n": 135,
        "hp": 80,
        "ttk": 1.85,
        "kps": 73,
        "dps_req": 5871,
        "event": null
      },
      {
        "t": 330,
        "n": 148,
        "hp": 86,
        "ttk": 1.98,
        "kps": 74.7,
        "dps_req": 6444,
        "event": "密诏双版本"
      },
      {
        "t": 360,
        "n": 160,
        "hp": 93,
        "ttk": 2.1,
        "kps": 76.2,
        "dps_req": 7049,
        "event": "六堂官六连波"
      },
      {
        "t": 390,
        "n": 165,
        "hp": 99,
        "ttk": 2.17,
        "kps": 75.9,
        "dps_req": 7527,
        "event": null
      },
      {
        "t": 420,
        "n": 170,
        "hp": 106,
        "ttk": 2.25,
        "kps": 75.6,
        "dps_req": 8039,
        "event": "戒严封口"
      },
      {
        "t": 450,
        "n": 175,
        "hp": 114,
        "ttk": 2.33,
        "kps": 75.3,
        "dps_req": 8588,
        "event": null
      },
      {
        "t": 480,
        "n": 180,
        "hp": 122,
        "ttk": 2.4,
        "kps": 75,
        "dps_req": 9177,
        "event": null
      }
    ],
    "weapons": [
      {
        "id": "wei_san_que_yi",
        "name": "围三阙一",
        "role": "main_control",
        "levels": [
          {
            "lv": 1,
            "share": 0.4,
            "desc": "身后留出缺口，怪向缺口聚拢"
          },
          {
            "lv": 2,
            "share": 0.52,
            "desc": "缺口加宽，聚拢速度+20%"
          },
          {
            "lv": 3,
            "share": 0.64,
            "desc": "阙口带缓速，边缘伤害+30%"
          },
          {
            "lv": 4,
            "share": 0.76,
            "desc": "收网瞬间圈内追加一次收割"
          },
          {
            "lv": 5,
            "share": 0.88,
            "desc": "可同时开第二个阙口"
          },
          {
            "lv": 6,
            "share": 1,
            "desc": "演化「阙合」：双阙闭合，圈内被拉向中心并吃3倍收割",
            "evolve": true
          }
        ]
      },
      {
        "id": "chi_bi_fire",
        "name": "赤壁火攻",
        "role": "zone",
        "levels": [
          {
            "lv": 1,
            "share": 0.22,
            "desc": "拖出3秒火带"
          },
          {
            "lv": 2,
            "share": 0.3,
            "desc": "持续5秒，宽度+1"
          },
          {
            "lv": 3,
            "share": 0.38,
            "desc": "可折弯，拐角伤害+50%"
          },
          {
            "lv": 4,
            "share": 0.46,
            "desc": "引燃路过的「燧」产生二次爆"
          },
          {
            "lv": 5,
            "share": 0.54,
            "desc": "同时存在两条火带"
          },
          {
            "lv": 6,
            "share": 0.62,
            "desc": "演化「连舻」：火带连成一片，风向统一推向一侧",
            "evolve": true
          }
        ]
      },
      {
        "id": "bei_jiu",
        "name": "杯酒释兵权",
        "role": "summon",
        "levels": [
          {
            "lv": 1,
            "share": 0.2,
            "desc": "召2名乡勇推进8秒"
          },
          {
            "lv": 2,
            "share": 0.27,
            "desc": "乡勇4名，存活+3秒"
          },
          {
            "lv": 3,
            "share": 0.34,
            "desc": "乡勇持盾，可挡一次远程"
          },
          {
            "lv": 4,
            "share": 0.41,
            "desc": "乡勇倒下留2秒威慑场"
          },
          {
            "lv": 5,
            "share": 0.48,
            "desc": "可指定推进方向，形成移动墙"
          },
          {
            "lv": 6,
            "share": 0.55,
            "desc": "演化「释甲」：卸甲成墙，5秒无敌并反弹接触伤害",
            "evolve": true
          }
        ]
      },
      {
        "id": "lian_nu",
        "name": "机关连弩",
        "role": "turret",
        "levels": [
          {
            "lv": 1,
            "share": 0.18,
            "desc": "布1座弩台，自动射击6秒"
          },
          {
            "lv": 2,
            "share": 0.24,
            "desc": "弩台2座，射速+20%"
          },
          {
            "lv": 3,
            "share": 0.3,
            "desc": "同点可叠放双台"
          },
          {
            "lv": 4,
            "share": 0.36,
            "desc": "穿透2目标"
          },
          {
            "lv": 5,
            "share": 0.42,
            "desc": "弩台4座，覆盖交叉"
          },
          {
            "lv": 6,
            "share": 0.48,
            "desc": "演化「连环」：弩台共享目标，集火同一敌人",
            "evolve": true
          }
        ]
      }
    ],
    "rumor_cards": [
      {
        "id": "yuan_night",
        "name": "袁慰亭夜谈",
        "source": "《戊戌日记》自述",
        "gain": "召一名兵助战20秒",
        "cost": {
          "zheng": -1,
          "tag": "孤证"
        }
      },
      {
        "id": "prison_poem",
        "name": "狱壁诗",
        "source": "《清议报》刊本",
        "gain": "攻速+15%至终局",
        "cost": {
          "zheng": -1,
          "tag": "改笔"
        }
      },
      {
        "id": "yidai_zhao",
        "name": "衣带诏",
        "source": "康有为刊布本",
        "gain": "免死一次",
        "cost": {
          "zheng": -1,
          "tag": "伪"
        }
      },
      {
        "id": "he_ding_xue",
        "name": "鹤顶血",
        "source": "药铺口传",
        "gain": "本局复活免费",
        "cost": {
          "zheng": -1,
          "tag": "时序存疑"
        }
      },
      {
        "id": "six_names",
        "name": "六君子名录",
        "source": "坊间名录",
        "gain": "六人各给一张增益",
        "cost": {
          "zheng": -1,
          "tag": "一人名字有误"
        }
      },
      {
        "id": "tianjin_review",
        "name": "天津阅兵",
        "source": "衙役口传",
        "gain": "提前30秒看到下一波",
        "cost": {
          "zheng": -1,
          "tag": "道听"
        }
      },
      {
        "id": "lao_foye",
        "name": "老佛爷",
        "source": "太监口语",
        "gain": "全屏清场一次",
        "cost": {
          "zheng": -1,
          "tag": "称谓不合档案"
        }
      },
      {
        "id": "kang_saint",
        "name": "康圣人",
        "source": "保皇会宣传",
        "gain": "卡池升一档",
        "cost": {
          "zheng": -1,
          "tag": "宣传"
        }
      },
      {
        "id": "four_nations",
        "name": "四国合邦",
        "source": "弹章转述",
        "gain": "Boss血量-20%",
        "cost": {
          "zheng": -1,
          "tag": "政敌口吻"
        }
      },
      {
        "id": "zhao_xin",
        "name": "昭信票",
        "source": "市面票据",
        "gain": "碎片+50%",
        "cost": {
          "zheng": -1,
          "tag": "市井"
        }
      },
      {
        "id": "zhenfei_well",
        "name": "珍妃井",
        "source": "宫人私语",
        "gain": "回血30%",
        "cost": {
          "zheng": -1,
          "tag": "1900误置1898"
        }
      },
      {
        "id": "lou_ke",
        "name": "漏刻",
        "source": "钦天监口传",
        "gain": "Boss推迟15秒",
        "cost": {
          "zheng": -1,
          "tag": "口传"
        }
      }
    ],
    "dual_source_events": [
      {
        "id": "secret_edict",
        "name": "密诏",
        "archive": "赐杨锐原件：妥速筹商、密缮封奏、不致有拂圣意",
        "rumor": "康有为刊布：朕位且不保、设法相救"
      },
      {
        "id": "yuan_shikai",
        "name": "袁世凯",
        "archive": "初五返津未开口，初六晚知训政后和盘托出",
        "rumor": "初四即告密，政变由他而起"
      },
      {
        "id": "six_gentlemen",
        "name": "六君子",
        "archive": "上谕六人，各自身份不同",
        "rumor": "六人同党，齐声就义"
      },
      {
        "id": "edict_count",
        "name": "诏令数",
        "archive": "约百道（口径不一，取中）",
        "rumor": "二百余道，一日数诏"
      },
      {
        "id": "shiwu_bao",
        "name": "时务报",
        "archive": "销万余份，69册",
        "rumor": "销一万七千份，中国有报以来所未有"
      },
      {
        "id": "poem_text",
        "name": "就义诗",
        "archive": "手掷欧刀仰天笑，留将公罪后人论",
        "rumor": "我自横刀向天笑，去留肝胆两昆仑"
      },
      {
        "id": "siege_yiheyuan",
        "name": "围园",
        "archive": "光绪不知情，维新派自谋",
        "rumor": "光绪默许，帝党合谋"
      },
      {
        "id": "coup_cause",
        "name": "政变主因",
        "archive": "兵权与合邦触动后党",
        "rumor": "变法本身触怒慈禧"
      }
    ],
    "boss": {
      "id": "lou_ke",
      "name": "漏刻",
      "spawn_sec": 420,
      "hp": 121440,
      "hp_formula": "8039 * 30 * 0.5 (30s effective window)",
      "phase_count": 4,
      "phase_token": "更筹",
      "phase_window_sec": 45,
      "effective_window_sec": 30,
      "name_nodes": 6,
      "copy_dwell_sec": 0.6,
      "copy_slow": 0.3
    },
    "names": {
      "first_sec": 60,
      "gap_sec": 30,
      "max_alive": 3,
      "doc_first_sec": 90,
      "doc_gap_sec": 45
    },
    "scoring": {
      "cells": 12,
      "score_by_state": {
        "dual": 2,
        "single_tagged": 1,
        "rumor": 0.5,
        "blank": 0
      },
      "denominator": 24,
      "rumor_penalty": 5,
      "tiers": [
        {
          "id": "yi",
          "min_zheng": 80,
          "abs_t_max": 0.2,
          "seal": "intact"
        },
        {
          "id": "yi_lean",
          "min_zheng": 80,
          "abs_t_max": 999,
          "seal": "chipped"
        },
        {
          "id": "praise_or_censure",
          "min_zheng": 60,
          "abs_t_max": 999,
          "seal": "normal"
        },
        {
          "id": "single_source",
          "min_zheng": 0,
          "abs_t_max": 999,
          "seal": "blurred"
        }
      ],
      "worked_example": {
        "dual": 6,
        "single_tagged": 4,
        "rumor": 1,
        "blank": 1,
        "rumor_cards": 1
      }
    },
    "tutorial": {
      "duration_sec": 180,
      "onscreen_cap": 45,
      "hp_base": 30,
      "hp_growth": 1.08,
      "ttk_from": 0.5,
      "ttk_to": 0.8,
      "beats": [
        {
          "t": 0,
          "beat": "黑屏一行：光绪二十四年四月二十三"
        },
        {
          "t": 3,
          "beat": "诏书落下，纸屑成灰"
        },
        {
          "t": 6,
          "beat": "跟手摇杆：拇指按下即出现，抬手即消失"
        },
        {
          "t": 20,
          "beat": "第一只蝗入场，自动攻击启动"
        },
        {
          "t": 35,
          "beat": "第一次三选一，其中一张标「传闻·来源：坊间名录」"
        },
        {
          "t": 50,
          "beat": "收网首次演示：阙口出现在身后"
        },
        {
          "t": 80,
          "beat": "第一波20只，教「往口子里退」"
        },
        {
          "t": 110,
          "beat": "第一次记名：单个文书点，抄一句诏书残句"
        },
        {
          "t": 150,
          "beat": "第二波约38只，火带若已解锁则引导拖一次"
        },
        {
          "t": 175,
          "beat": "戒严音效，城门落锁，屏幕转暗"
        },
        {
          "t": 180,
          "beat": "结算只出一行：你抄完了1页；证62→颂"
        }
      ]
    }
  };
}
