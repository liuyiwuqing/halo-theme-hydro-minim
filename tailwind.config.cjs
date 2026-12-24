/** @type {import('tailwindcss').Config} */
module.exports = {
  // 只扫描模板源码，避免把生成产物/文档计入候选集导致工具类膨胀
  content: ["./src/**/*.html"],
  safelist: ["hidden"],
  theme: {
    extend: {},
  },
  plugins: [],
};
