# Habit Tracker 🔥

习惯追踪器 - 记录习惯、追踪连续天数、养成好习惯

## 功能

- ✅ **习惯记录** - 快速打卡，记录完成情况
- ✅ **连续追踪** - 自动计算 streak，激励坚持
- ✅ **目标设置** - 设置每日/每周目标
- ✅ **统计报告** - 习惯完成率、趋势分析
- ✅ **提醒功能** - 可配置定时提醒
- ✅ **数据可视化** - 日历视图，一目了然

## 使用

### 添加习惯

对我说：
- "添加习惯：每天运动"
- "新习惯：阅读30分钟"
- "我要养成冥想的习惯"

### 打卡

对我说：
- "打卡运动"
- "完成了阅读"
- "今天冥想了"

### 查看状态

对我说：
- "习惯状态"
- "我的streak"
- "本周习惯完成情况"

## 预设习惯模板

| 类别 | 习惯 |
|------|------|
| 健康 | 运动、喝水、早睡、早起 |
| 学习 | 阅读、学英语、编程 |
| 心理 | 冥想、写日记、感恩 |
| 生活 | 整理、记账、复盘 |

## 工具

### habit_add
添加新习惯：`habit_add(name, category?, frequency?, goal?)`

### habit_checkin
打卡：`habit_checkin(name, note?)`

### habit_status
查看状态：`habit_status(name?)`

### habit_report
生成报告：`habit_report(period)`

### habit_edit
编辑习惯：`habit_edit(name, updates)`

### habit_delete
删除习惯：`habit_delete(name)`

## 数据存储

习惯数据存储在 `~/.habit-tracker/` 目录：

```
~/.habit-tracker/
├── habits.json      # 习惯配置
├── checkins/        # 打卡记录
│   ├── 2026-03-30.json
│   └── ...
└── stats.json       # 统计数据
```

## Streak 计算

- **当前 streak**：连续打卡天数
- **最长 streak**：历史最长连续记录
- **断掉后重置**：一天未打卡，streak 归零

## 安装

```bash
npm install @zsc-glitch/habit-tracker
```

或通过 ClawHub：

```bash
npx clawhub@latest install habit-tracker
```

## 配置

```json
{
  "skills": {
    "entries": {
      "habit_tracker": {
        "enabled": true,
        "config": {
          "dataDir": "~/.habit-tracker",
          "reminderEnabled": true,
          "reminderTime": "21:00"
        }
      }
    }
  }
}
```

## License

MIT

---

Made with 🔥 by 小影
