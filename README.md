# 回音四格

Joke Bear 陪伴的四音板记忆序列游戏。听小熊弹一段旋律，再照着顺序点回来；每一轮都会多一个音。

## 本地运行

```bash
npm install --legacy-peer-deps
npm run dev
```

开发端口为 `5301`，预览端口为 `4301`。

## 验证

```bash
npm test
npm run build
npx vite preview --port 4301 --strictPort
npm run test:browser
```

浏览器测试默认访问 `http://127.0.0.1:4301/`，可用 `GAME_URL` 覆盖。

## 玩法

- 四个音板分别对应键盘 `1` 到 `4`。
- 小熊播放序列后，按相同顺序点按；整轮正确进入下一轮。
- 点错可重试本轮，也可以重新开始。
- 最佳轮次保存在浏览器本地。

线上地址：<https://raingor.github.io/memory-sequence/>
