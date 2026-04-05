/**
 * Habit Tracker Plugin
 * 习惯追踪器 - 记录习惯、追踪连续天数、养成好习惯
 */
import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { Type } from "@sinclair/typebox";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
// 获取数据目录
function getDataDir(config) {
    const dir = config?.dataDir || process.env.HABIT_TRACKER_DIR || "~/.habit-tracker";
    return dir.replace("~", os.homedir());
}
// 获取今天的日期字符串
function getTodayDate() {
    return new Date().toISOString().slice(0, 10);
}
// 获取昨天的日期字符串
function getYesterdayDate() {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return yesterday.toISOString().slice(0, 10);
}
// 生成习惯 ID（改进：时间戳 + 8位随机，防冲突）
function generateId() {
    return `habit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
// 确保目录存在
async function ensureDir(dir) {
    try {
        await fs.mkdir(dir, { recursive: true });
    }
    catch {
        // 目录已存在
    }
}
// 读取 JSON 文件
async function readJsonFile(filepath, defaultValue) {
    try {
        const content = await fs.readFile(filepath, "utf-8");
        return JSON.parse(content);
    }
    catch {
        return defaultValue;
    }
}
// 写入 JSON 文件（原子写入：先写临时文件再 rename，防止崩溃损坏数据）
async function writeJsonFile(filepath, data) {
    const tmp = filepath + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf-8");
    await fs.rename(tmp, filepath);
}
// 获取习惯文件路径
function getHabitsFilePath(dataDir) {
    return path.join(dataDir, "habits.json");
}
// 获取打卡文件路径
function getCheckinsFilePath(dataDir, date) {
    return path.join(dataDir, "checkins", `${date}.json`);
}
// 获取统计文件路径
function getStatsFilePath(dataDir) {
    return path.join(dataDir, "stats.json");
}
// 加载所有习惯
async function loadHabits(dataDir) {
    return readJsonFile(getHabitsFilePath(dataDir), []);
}
// 保存习惯列表
async function saveHabits(dataDir, habits) {
    await ensureDir(dataDir);
    await writeJsonFile(getHabitsFilePath(dataDir), habits);
}
// 加载指定日期的打卡记录
async function loadCheckins(dataDir, date) {
    return readJsonFile(getCheckinsFilePath(dataDir, date), []);
}
// 保存打卡记录
async function saveCheckins(dataDir, date, checkins) {
    const checkinsDir = path.join(dataDir, "checkins");
    await ensureDir(checkinsDir);
    await writeJsonFile(getCheckinsFilePath(dataDir, date), checkins);
}
// 加载统计数据
async function loadStats(dataDir) {
    return readJsonFile(getStatsFilePath(dataDir), {});
}
// 保存统计数据
async function saveStats(dataDir, stats) {
    await ensureDir(dataDir);
    await writeJsonFile(getStatsFilePath(dataDir), stats);
}
// 计算 streak
async function calculateStreak(dataDir, habitId) {
    const checkinsDir = path.join(dataDir, "checkins");
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    try {
        const files = await fs.readdir(checkinsDir);
        const dates = files
            .filter(f => f.endsWith(".json"))
            .map(f => f.replace(".json", ""))
            .sort()
            .reverse();
        // 检查今天或昨天是否打卡
        const today = getTodayDate();
        const yesterday = getYesterdayDate();
        let hasRecentCheckin = false;
        for (const date of dates) {
            const checkins = await loadCheckins(dataDir, date);
            const hasCheckin = checkins.some(c => c.habitId === habitId);
            if (hasCheckin) {
                if (date === today || date === yesterday) {
                    hasRecentCheckin = true;
                }
                tempStreak++;
                if (tempStreak > longestStreak) {
                    longestStreak = tempStreak;
                }
            }
            else {
                // 断了，重置临时 streak
                if (tempStreak > 0 && !hasRecentCheckin) {
                    // 如果已经断开了，停止计算当前 streak
                    break;
                }
                tempStreak = 0;
            }
        }
        // 当前 streak 从今天/昨天开始计算
        if (hasRecentCheckin) {
            currentStreak = tempStreak;
        }
    }
    catch {
        // 目录不存在
    }
    return { current: currentStreak, longest: longestStreak };
}
// 获取习惯的 emoji
function getCategoryEmoji(category) {
    const emojis = {
        health: "💪",
        learning: "📚",
        mindfulness: "🧘",
        life: "🏠",
        custom: "⭐",
    };
    return emojis[category];
}
// 频率 Schema
const FrequencySchema = Type.Union([
    Type.Literal("daily"),
    Type.Literal("weekly"),
]);
// 类别 Schema
const CategorySchema = Type.Union([
    Type.Literal("health"),
    Type.Literal("learning"),
    Type.Literal("mindfulness"),
    Type.Literal("life"),
    Type.Literal("custom"),
]);
// 报告周期 Schema
const ReportPeriodSchema = Type.Union([
    Type.Literal("week"),
    Type.Literal("month"),
    Type.Literal("year"),
]);
// 插件入口
export default definePluginEntry({
    id: "habit-tracker",
    name: "Habit Tracker",
    description: "习惯追踪器 - 记录习惯、追踪连续天数、养成好习惯",
    register(api) {
        const config = api.pluginConfig;
        // 添加习惯
        api.registerTool({
            name: "habit_add",
            label: "添加习惯",
            description: "添加一个新习惯进行追踪",
            parameters: Type.Object({
                name: Type.String(),
                category: Type.Optional(CategorySchema),
                frequency: Type.Optional(FrequencySchema),
                goal: Type.Optional(Type.Number()),
                emoji: Type.Optional(Type.String()),
            }),
            async execute(toolCallId, params) {
                try {
                    const dataDir = getDataDir(config);
                    const habits = await loadHabits(dataDir);
                    // 检查是否已存在同名习惯
                    if (habits.some(h => h.name.toLowerCase() === params.name.toLowerCase())) {
                        return {
                            content: [
                                {
                                    type: "text",
                                    text: `⚠️ 习惯 "${params.name}" 已存在`,
                                },
                            ],
                            details: { exists: true },
                        };
                    }
                    const habit = {
                        id: generateId(),
                        name: params.name,
                        category: params.category || "custom",
                        frequency: params.frequency || "daily",
                        goal: params.goal,
                        createdAt: new Date().toISOString(),
                        emoji: params.emoji || getCategoryEmoji(params.category || "custom"),
                    };
                    habits.push(habit);
                    await saveHabits(dataDir, habits);
                    // 初始化统计
                    const stats = await loadStats(dataDir);
                    stats[habit.id] = {
                        habitId: habit.id,
                        currentStreak: 0,
                        longestStreak: 0,
                        totalCheckins: 0,
                    };
                    await saveStats(dataDir, stats);
                    return {
                        content: [
                            {
                                type: "text",
                                text: `✅ 已添加习惯\n\n${habit.emoji} **${habit.name}**\n类别: ${habit.category}\n频率: ${habit.frequency === "daily" ? "每日" : "每周"}${habit.goal ? `\n目标: ${habit.goal}次/${habit.frequency === "daily" ? "周" : "月"}` : ""}`,
                            },
                        ],
                        details: { id: habit.id },
                    };
                }
                catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `❌ 添加失败: ${error instanceof Error ? error.message : String(error)}`,
                            },
                        ],
                        details: { error: true },
                    };
                }
            },
        }, { optional: true });
        // 打卡
        api.registerTool({
            name: "habit_checkin",
            label: "习惯打卡",
            description: "完成习惯打卡",
            parameters: Type.Object({
                name: Type.String(),
                note: Type.Optional(Type.String()),
            }),
            async execute(toolCallId, params) {
                try {
                    const dataDir = getDataDir(config);
                    const habits = await loadHabits(dataDir);
                    // 查找习惯
                    const habit = habits.find(h => h.name.toLowerCase() === params.name.toLowerCase());
                    if (!habit) {
                        return {
                            content: [
                                {
                                    type: "text",
                                    text: `❌ 未找到习惯 "${params.name}"\n\n使用 "habit_add" 添加新习惯`,
                                },
                            ],
                            details: { notFound: true },
                        };
                    }
                    const today = getTodayDate();
                    const checkins = await loadCheckins(dataDir, today);
                    // 检查今天是否已打卡
                    if (checkins.some(c => c.habitId === habit.id)) {
                        return {
                            content: [
                                {
                                    type: "text",
                                    text: `✅ 今天已打卡 ${habit.emoji} **${habit.name}**`,
                                },
                            ],
                            details: { alreadyChecked: true },
                        };
                    }
                    // 添加打卡记录
                    const checkin = {
                        habitId: habit.id,
                        date: today,
                        timestamp: new Date().toISOString(),
                        note: params.note,
                    };
                    checkins.push(checkin);
                    await saveCheckins(dataDir, today, checkins);
                    // 更新统计
                    const stats = await loadStats(dataDir);
                    const habitStats = stats[habit.id] || {
                        habitId: habit.id,
                        currentStreak: 0,
                        longestStreak: 0,
                        totalCheckins: 0,
                    };
                    habitStats.totalCheckins++;
                    habitStats.lastCheckin = today;
                    // 重新计算 streak
                    const { current, longest } = await calculateStreak(dataDir, habit.id);
                    habitStats.currentStreak = current;
                    habitStats.longestStreak = Math.max(longest, habitStats.longestStreak);
                    stats[habit.id] = habitStats;
                    await saveStats(dataDir, stats);
                    return {
                        content: [
                            {
                                type: "text",
                                text: `🔥 打卡成功！\n\n${habit.emoji} **${habit.name}**\n当前连续: ${habitStats.currentStreak} 天\n最长连续: ${habitStats.longestStreak} 天\n总打卡: ${habitStats.totalCheckins} 次`,
                            },
                        ],
                        details: { streak: habitStats.currentStreak },
                    };
                }
                catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `❌ 打卡失败: ${error instanceof Error ? error.message : String(error)}`,
                            },
                        ],
                        details: { error: true },
                    };
                }
            },
        }, { optional: true });
        // 查看状态
        api.registerTool({
            name: "habit_status",
            label: "习惯状态",
            description: "查看习惯状态和连续打卡天数",
            parameters: Type.Object({
                name: Type.Optional(Type.String()),
            }),
            async execute(toolCallId, params) {
                try {
                    const dataDir = getDataDir(config);
                    const habits = await loadHabits(dataDir);
                    const stats = await loadStats(dataDir);
                    const today = getTodayDate();
                    const todayCheckins = await loadCheckins(dataDir, today);
                    if (params.name) {
                        // 查看单个习惯
                        const habit = habits.find(h => h.name.toLowerCase() === params.name.toLowerCase());
                        if (!habit) {
                            return {
                                content: [
                                    { type: "text", text: `❌ 未找到习惯 "${params.name}"` },
                                ],
                                details: { notFound: true },
                            };
                        }
                        const habitStats = stats[habit.id] || { currentStreak: 0, longestStreak: 0, totalCheckins: 0 };
                        const checkedToday = todayCheckins.some(c => c.habitId === habit.id);
                        return {
                            content: [
                                {
                                    type: "text",
                                    text: `${habit.emoji} **${habit.name}**\n\n今日: ${checkedToday ? "✅ 已打卡" : "⬜ 未打卡"}\n当前连续: ${habitStats.currentStreak} 天 🔥\n最长连续: ${habitStats.longestStreak} 天\n总打卡: ${habitStats.totalCheckins} 次`,
                                },
                            ],
                            details: { stats: habitStats },
                        };
                    }
                    // 查看所有习惯
                    if (habits.length === 0) {
                        return {
                            content: [
                                { type: "text", text: "📭 暂无习惯记录\n\n使用 \"添加习惯: xxx\" 开始追踪" },
                            ],
                            details: { count: 0 },
                        };
                    }
                    const habitList = habits.map(h => {
                        const s = stats[h.id] || { currentStreak: 0, longestStreak: 0, totalCheckins: 0 };
                        const checked = todayCheckins.some(c => c.habitId === h.id);
                        return `${checked ? "✅" : "⬜"} ${h.emoji} ${h.name} - 🔥${s.currentStreak}天`;
                    }).join("\n");
                    const checkedCount = habits.filter(h => todayCheckins.some(c => c.habitId === h.id)).length;
                    return {
                        content: [
                            {
                                type: "text",
                                text: `📊 习惯状态 (${checkedCount}/${habits.length} 今日已完成)\n\n${habitList}`,
                            },
                        ],
                        details: { count: habits.length, checkedToday: checkedCount },
                    };
                }
                catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `❌ 获取状态失败: ${error instanceof Error ? error.message : String(error)}`,
                            },
                        ],
                        details: { error: true },
                    };
                }
            },
        }, { optional: true });
        // 生成报告
        api.registerTool({
            name: "habit_report",
            label: "习惯报告",
            description: "生成习惯完成情况报告",
            parameters: Type.Object({
                period: ReportPeriodSchema,
            }),
            async execute(toolCallId, params) {
                try {
                    const dataDir = getDataDir(config);
                    const habits = await loadHabits(dataDir);
                    const stats = await loadStats(dataDir);
                    if (habits.length === 0) {
                        return {
                            content: [
                                { type: "text", text: "📭 暂无习惯记录" },
                            ],
                            details: { count: 0 },
                        };
                    }
                    // 计算日期范围
                    const days = params.period === "week" ? 7 : params.period === "month" ? 30 : 365;
                    const periodLabel = params.period === "week" ? "本周" : params.period === "month" ? "本月" : "今年";
                    // 收集打卡数据
                    const checkinsDir = path.join(dataDir, "checkins");
                    let totalCheckins = 0;
                    const habitCheckins = {};
                    try {
                        const files = await fs.readdir(checkinsDir);
                        const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                        for (const file of files) {
                            const date = file.replace(".json", "");
                            if (date >= cutoffDate) {
                                const checkins = await loadCheckins(dataDir, date);
                                totalCheckins += checkins.length;
                                for (const c of checkins) {
                                    habitCheckins[c.habitId] = (habitCheckins[c.habitId] || 0) + 1;
                                }
                            }
                        }
                    }
                    catch {
                        // 目录不存在
                    }
                    // 排序习惯按打卡次数
                    const sortedHabits = [...habits].sort((a, b) => {
                        const aCount = habitCheckins[a.id] || 0;
                        const bCount = habitCheckins[b.id] || 0;
                        return bCount - aCount;
                    });
                    const habitReport = sortedHabits.map(h => {
                        const count = habitCheckins[h.id] || 0;
                        const s = stats[h.id] || { currentStreak: 0, longestStreak: 0 };
                        return `${h.emoji} ${h.name}: ${count}次 | 🔥${s.currentStreak}天`;
                    }).join("\n");
                    // 计算完成率
                    const expectedCheckins = habits.length * days;
                    const completionRate = expectedCheckins > 0 ? Math.round((totalCheckins / expectedCheckins) * 100) : 0;
                    return {
                        content: [
                            {
                                type: "text",
                                text: `📊 ${periodLabel}习惯报告\n\n总打卡: ${totalCheckins} 次\n完成率: ${completionRate}%\n习惯数: ${habits.length}\n\n详细:\n${habitReport}`,
                            },
                        ],
                        details: { totalCheckins, completionRate, period: params.period },
                    };
                }
                catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `❌ 生成报告失败: ${error instanceof Error ? error.message : String(error)}`,
                            },
                        ],
                        details: { error: true },
                    };
                }
            },
        }, { optional: true });
        // 删除习惯
        api.registerTool({
            name: "habit_delete",
            label: "删除习惯",
            description: "删除一个习惯（不会删除历史打卡记录）",
            parameters: Type.Object({
                name: Type.String(),
            }),
            async execute(toolCallId, params) {
                try {
                    const dataDir = getDataDir(config);
                    const habits = await loadHabits(dataDir);
                    const index = habits.findIndex(h => h.name.toLowerCase() === params.name.toLowerCase());
                    if (index === -1) {
                        return {
                            content: [
                                { type: "text", text: `❌ 未找到习惯 "${params.name}"` },
                            ],
                            details: { notFound: true },
                        };
                    }
                    const deleted = habits.splice(index, 1)[0];
                    await saveHabits(dataDir, habits);
                    // 同步清理 stats 数据
                    const stats = await loadStats(dataDir);
                    delete stats[deleted.id];
                    await saveStats(dataDir, stats);
                    return {
                        content: [
                            {
                                type: "text",
                                text: `🗑️ 已删除习惯 ${deleted.emoji} **${deleted.name}**\n\n历史打卡记录已保留，统计数据已清理`,
                            },
                        ],
                        details: { deleted: deleted.id },
                    };
                }
                catch (error) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: `❌ 删除失败: ${error instanceof Error ? error.message : String(error)}`,
                            },
                        ],
                        details: { error: true },
                    };
                }
            },
        }, { optional: true });
    },
});
//# sourceMappingURL=index.js.map