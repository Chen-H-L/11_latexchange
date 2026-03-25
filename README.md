# LaTeXChange

一个本地使用的网页工具，用来把 AI 生成的带 LaTeX 公式内容，转换成可预览、可导出 Word 的文档。

已实现功能
- 粘贴 AI 输出内容并一键生成预览
- 支持常见行内公式：$...$、\(...\)
- 支持常见独立公式：$$...$$、\[...\]
- 支持基础标题、段落、列表排版
- 导出 docx，公式按 Word 数学公式节点写入
- 不包含登录、注册等账号功能，适合你自己本地直接使用

启动方式
1. npm start
2. 浏览器打开 http://localhost:3000

运行要求
- 推荐在 Windows 上运行
- 若要导出 Word 可编辑公式，机器上需要有 Office 自带的 MML2OMML.XSL
- 当前代码会优先使用 Office 原生转换；如果运行环境不允许拉起 PowerShell，会退回 JS 转换作为兜底
- 当前仓库已经包含打包后的 dist 运行文件，正常启动不再依赖项目里的 node_modules 目录

如果你后面改了源码
1. npm install
2. npm run build
3. npm start

当前页面说明
- 左侧输入区：粘贴 AI 解答内容
- 右侧预览区：查看转换后的排版和公式效果
- 一键转换：生成预览
- 下载 Word：导出 docx

目录结构
- public/   前端页面、样式、交互
- dist/     打包后的可运行服务
- scripts/  打包后的修补脚本
- src/      内容解析、公式渲染、Word 导出
- server.js 本地服务入口
