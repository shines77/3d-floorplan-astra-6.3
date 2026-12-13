# 网页中的帧率、时序和镜头运动

## 从输入到显示

把鼠标移过一段距离时，要同时看相邻两帧的时间间隔和视角变化量。以每秒转动 90° 为例，30 FPS 每帧转 3°，60 FPS 每帧转 1.5°。同样的输入抖动，在快速转向或近距离经过家具时会更显眼。

1. 浏览器收集输入，可能合并多个移动样本。[motion.mjs](../src/motion.mjs) 按时间戳处理输入，[app.js](../src/app.js) 在浏览器提供的绘制时机采样相机姿态。
2. [graphics.mjs](../src/graphics.mjs) 根据帧率上限决定是否绘制。场景静止时省略绘制。演示另由 [music.mjs](../src/music.mjs) 校正音画时钟的累计偏差。
3. Three.js 在 CPU 上更新场景、剔除不可见物体并提交 WebGL 命令。GPU 处理阴影、镜面、主场景和后处理。两者的工作可以重叠。
4. 浏览器负责合成页面。网页能选择在哪个回调中提交，最终显示时刻还取决于 GPU、合成器和屏幕刷新。

Three.js 提供 [WebGLRenderer.setAnimationLoop](https://threejs.org/docs/pages/WebGLRenderer.html) 管理动画循环。项目使用的 Three.js r180 在普通网页中通过 [WebGLAnimation](https://github.com/mrdoob/three.js/blob/r180/src/renderers/webgl/WebGLAnimation.js) 请求动画帧。本项目直接调用 [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)。它通常跟随刷新率，在下一次重绘前回调，页面进入后台时可能暂停。

## 对照原生 OpenGL 的限帧方法

| 目标 | 网页可用的机制 | 项目选择 |
| --- | --- | --- |
| 等待已提交的 GPU 工作 | [gl.finish()](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/finish) 会阻塞调用线程，返回时仍无法确定像素何时显示 | 实时循环避免逐帧同步，给浏览器留出合成和输入处理时间 |
| 估算最近若干帧耗时 | performance.now() 可测 CPU 端调用时间。支持时可用 [GPU 计时查询](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) 测 GPU 执行命令的耗时 | 性能排查时异步读取已有结果，丢弃计时失效的数据。离线交付页不持续发起查询 |
| 让出剩余时间 | Windows 的 [Sleep(0)](https://learn.microsoft.com/en-us/windows/win32/api/synchapi/nf-synchapi-sleep) 让出剩余时间片，线程仍可运行。[setTimeout(fn, 0)](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout) 把函数排到后续任务，可能更晚才执行 | 提前返回，等待下一次浏览器绘制机会 |
| 最后 1～2 毫秒精确等待 | 主线程自旋会拖延输入处理和后续浏览器工作 | 保留下一帧的绝对目标时间，在回调里校正相位 |

若预估每帧工作要 10 毫秒，目标周期为 33.33 毫秒，预留 2 毫秒，则剩余约 21.33 毫秒。这个计算适合安排能自主唤醒的线程。网页里若等到第 21 毫秒才请求下一次回调，60 Hz 下可能已经错过第 16.67 毫秒那次机会。累加目标时刻能避免将提交耗时反复算进下一帧周期。关于同步调用的代价可参考 [WebGL 性能建议](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)。

## 帧率上限

网页默认选择“跟随屏幕”，使用浏览器提供的每次动画回调，静止时仍按需绘制。也可以选择 30、60、75、90、120、144、165、180 或 240 FPS。上限高于当前刷新率时，实际帧率仍受显示设备、浏览器调度和渲染速度影响。

本机已有的设置会继续生效，包括旧版自动保存的 60 FPS。可在“图像设置”中将“帧率上限”改回“跟随屏幕”。自动演示和普通浏览共用此设置。第四版 MP4 按固定 60 FPS 逐帧导出，采样率单独定义在 [export-paths.mjs](../tools/export-paths.mjs)。导出使用独立的浏览器上下文，切换导出帧率不会改写网页的帧率上限。

## 30 FPS 怎么排帧

| 固定刷新率 | 每帧占用的刷新次数 | 理想显示间隔 |
| --- | --- | --- |
| 59.94 Hz | 2 | 33.37 毫秒，约 29.97 FPS |
| 60 Hz | 2 | 33.33 毫秒 |
| 120 Hz | 4 | 33.33 毫秒 |
| 144 Hz | 平均 4.8，实际交替使用 4 和 5 | 27.78 或 34.72 毫秒 |

- 每次回调检查目标时间，过早就跳过。延迟达到目标周期的 48% 时从当前帧重新计时，避免一长一短两帧紧挨着出现。
- 当最近的刷新间隔和目标周期接近整数倍关系时，按误差的 8% 微调，单次最多 0.1 毫秒。这样可以跟踪 59.94 Hz 与 60 Hz 之间的微小偏差。非整数倍关系保留小数目标时刻。
- 指针拖动按相邻输入之间的线性变化计算一阶平滑响应。到绘制时，最多补偿最近 14 毫秒内的输入间隙，补偿不会越过当前目标。松手后仍准确停在原始目标角度。
- 页面上的 FPS 每约半秒更新，按实际参与绘制的浏览器帧时间戳统计。这个平均值无法表示帧间波动，也无法证明每一帧都已上屏。视频导出按帧号采样，视频角标表示编码帧率。

## 如何复查

运行 `npm.cmd run build` 和 `npm.cmd run test:tour`。测试包含多刷新率模拟、接近整数倍时连续 90 秒的排帧，以及有不规则输入间隔的匀速转向。模拟测试验证时间计算，浏览器测试覆盖播放、暂停、拖动进度和全屏。

本轮另在 Edge 离线环境下，用 1920 × 1080、高级画质和 30 FPS 上限，向全屋和漫游视角分别输入约 4 秒的匀速水平拖动。输入速度为每秒 1.6 弧度，跳过开头 12 帧后计算相邻转角的标准差。全屋由约 0.133° 降至 0.019°，漫游由约 0.136° 降至 0.001°。这是单机样本。真实鼠标事件、显示器刷新率和系统负载都会影响结果。

如需在另一台设备复核，固定画质和分辨率，在同一路径比较 30 和 60 FPS。优先看帧间隔分布、相邻转角和 GPU 耗时的第 95 百分位。WebGL 2 可用 EXT_disjoint_timer_query_webgl2 包围实际渲染调用，在后续帧检查 QUERY_RESULT_AVAILABLE，确认 GPU_DISJOINT_EXT 未置位后再读取纳秒值。不要在当前帧循环等待结果。
