# 室内材质与窗景资源

`src/maps` 中的贴图来自 [Poly Haven](https://polyhaven.com/license)，采用 CC0 许可。构建时将贴图连同渲染代码和户型原图嵌入 `dist/index.html`。本地打开不需要访问素材站。

| 文件前缀 | 原资产 | 用途 |
| --- | --- | --- |
| oak | [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) | 橱柜、餐桌、衣柜 |
| walnut | [Natural Walnut Veneer](https://polyhaven.com/a/natural_walnut_veneer) | 护墙、格栅、家具 |
| planks | [Wood Floor](https://polyhaven.com/a/wood_floor) | 卧室地板 |
| bath | [Marble 01](https://polyhaven.com/a/marble_01) | 卫浴和阳台地砖 |
| cotton | [Cotton Jersey](https://polyhaven.com/a/cotton_jersey) | 布料织纹 |
| weave | [Wool Boucle](https://polyhaven.com/a/wool_boucle) | 格纹软装 |
| day | [Hotel Rooftop Balcony](https://polyhaven.com/a/hotel_rooftop_balcony) | 白天窗景 |
| night | [Shanghai Bund](https://polyhaven.com/a/shanghai_bund) | 夜间窗景 |

材质取自 1K 贴图，转码为 WebP。diff 表示 sRGB 基色，nor 表示 OpenGL 切线空间法线，rough 表示粗糙度。日夜窗景由两个独立的 2K HDR 全景转换成 JPEG，均为示意景观，与房屋实际地理位置无关。
