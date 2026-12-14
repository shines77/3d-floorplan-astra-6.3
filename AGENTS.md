# 项目协作约定

## 基本要求

- 你是一名资深前端工程师 / 资深后端工程师 / 资深 UI/UX 设计师
- 遇到不确定的地方先问我
- 为了减少对上下文的污染，所有的文档在 `AGENTS.md` 中只保存文档的引用和简单介绍，便于索引和按需加载

## 项目设定

- 3DFloorPlan Astra 是一套基于约 154.8 m² 三室两厅两卫户型的离线 3D 住宅演示，支持全屋、俯视、第一人称漫游、智能家居交互与自动演示。
- 交付入口是可直接打开的单文件 [dist/index.html](dist/index.html)，运行时需要支持 WebGL 2 的浏览器。保持离线可用，修改源码后重新构建并同步提交生成页，避免直接编辑打包内容。

## 架构设计与项目目录

- [build.cjs](build.cjs) 使用 esbuild 将前端脚本、[界面模板](src/view.html)、[户型原图](floorplans/三室两厅两卫-尊崇大三居-户型平面图.jpg) 和 [材质贴图](src/maps/) 打包到 HTML。
- [src/app.js](src/app.js) 管理分阶段加载、Three.js 场景、灯光、镜面、设备与交互。[graphics.mjs](src/graphics.mjs) 管理画质和 FPS，[motion.mjs](src/motion.mjs) 处理指针输入与镜头平滑，[gallery.mjs](src/gallery.mjs) 生成电视画面。
- [i18n.mjs](src/i18n.mjs) 管理简体中文和英文界面、交互提示与演示字幕。手动选择优先，否则按浏览器首选语言显示简体中文或英文。新增文案同步维护英文翻译，保留原始户型图及场景数据。
- [room-labels.mjs](src/room-labels.mjs) 管理全屋与俯视视图的房间标签、位置投影、重叠避让和显示偏好。
- [navigation.mjs](src/navigation.mjs) 与 [picking.mjs](src/picking.mjs) 处理碰撞及拾取遮挡。[audio.mjs](src/audio.mjs) 与 [acoustics.mjs](src/acoustics.mjs) 处理 Web Audio 音效和空间传播。
- [tour.mjs](src/tour.mjs) 管理两版共用的 25 阶段演示和默认漫游版 v5.1，[pan-tour.mjs](src/pan-tour.mjs) 定义横摇版 v3.1 的起止角度、角速度和 0.9 秒定格。定格只停相机。[film.mjs](src/film.mjs) 合成画面与字幕，[music.mjs](src/music.mjs) 管理播放时钟，[score.mjs](src/score.mjs) 按版本合成配乐。
- [tools/](tools/) 包含逐帧导出、配乐混音和视频编码脚本。[export-paths.mjs](tools/export-paths.mjs) 定义版本和输出路径。`.cache/` 存放临时文件，`output/` 存放本地成片与 [Playwright 脚本及测试截图](output/playwright/)。
- [showcase.mjs](output/playwright/showcase.mjs) 从离线网页采集全屋、厨房和夜景的中英文 [介绍图](screenshots/)，每种语言三张，尺寸为 856×480。

## 项目命令

在仓库根目录使用 Node.js 18 或更高版本和 npm。以下为 Windows PowerShell 命令，脚本定义见 [package.json](package.json)。

| 命令 | 用途 |
| --- | --- |
| `npm.cmd ci` | 根据锁文件安装依赖 |
| `npm.cmd run build` | 重新生成离线页面 |
| `npm.cmd test` | 检查交互、设备、灯光、漫游和移动端 |
| `npm.cmd run test:i18n` | 检查离线语言切换、语言记忆、设备状态和演示字幕 |
| `npm.cmd run test:tour` | 检查自动演示、播放控制、画质和音画同步 |
| `npm.cmd run test:spatial` | 使用实际场景检查碰撞、门扇、点火及空间音效 |
| `npm.cmd run screenshots` | 重新构建，用 Edge 与 FFmpeg 更新中英文 README 各三张截图 |
| `npm.cmd run video` | 构建后用 Edge、WebCodecs、FFmpeg 和 ffprobe 导出并验证 MP4 |

- 浏览器测试使用本机 Microsoft Edge。`test`、`test:i18n` 和 `test:tour` 读取生成页，运行前先构建。`test:spatial` 直接打包源码并注入检查逻辑。检查测试产生的截图差异，只提交与本阶段相关的变更。
- 网页默认使用高级画质，帧率跟随屏幕。视频在独立浏览器上下文中使用简体中文和极致画质，按固定 1080p、60 FPS 逐帧导出，不改动网页帧率设置，右上角只显示帧率。`test:tour` 可用 `data-debug-frame` 单独验证帧号，无需编码成片。
- 网页预览和视频导出是独立步骤。只要求预览时不导出。用户要求导出但未指定版本时，先请用户选择漫游版 v5.1 或横摇版 v3.1。已指定时直接用 `npm.cmd run video -- v5.1` 或 `npm.cmd run video -- v3.1`，保留已有成片。详见 [导出入口](tools/video.mjs)。

## 项目文档

详细说明按需放入 `docs/`，此处保留索引和简短介绍。

- [中文 README](README.md) 为默认入口，[English README](README.en.md) 为英文版。同步维护操作说明、命令、截图和原始提示词出处。
- [LICENSE](LICENSE) 为 CC-BY-SA-4.0 全文。保留第三方素材与依赖的原许可和署名，详见 [README](README.md#许可与署名)。
- [帧率与镜头运动](docs/frame-pacing.md) 说明浏览器调度、GPU 计时、限帧和输入平滑的实现与验证。
- [室内材质与窗景资源](docs/materials.md) 记录素材来源、许可、文件命名和用途。

## 沟通规则

- 默认响应语言：简体中文
- 交互协议：全程使用简体中文同用户沟通或汇报，提供简洁有力的进展总结

## Git 约定

- 使用 Git 管理仓库，提交信息遵循 Conventional Commits
- 每个有意义的阶段性变更都要单独提交，不堆成一个大提交
- 提交信息主体使用中文，格式：`前缀: [模块]变更的内容`，前缀如 `feat`、`fix`、`refactor`、`docs`、`test`、`build`、`chore` 保持常规英文短词
- 首行简要描述核心变更；空行后补充中文详细说明，必要时用项目符号列出实现细节、原因和验证结果
- 编辑前和提交前检查 `git status` 与相关 diff；只暂存本阶段文件，不使用 `git add .` 或 `git add -A` 混入无关文件
- 不覆盖、重置、清理或丢弃用户已有的无关修改；禁止使用 `git reset --hard`、`git clean` 等破坏性命令
- 除非用户要求，永远不要主动 push，让用户自己手动 push
