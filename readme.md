# 安裝套件
```
npm install
```

# 測試轉換結果
```
npm test
```

# 修正轉錯的字
OpenCC 轉錯時，在 `s2t-rules.js`（簡轉繁）或 `t2s-rules.js`（繁轉簡）加一條規則，
再把句子加進 `test/cases.js`，跑 `npm test` 確認沒有影響到其他句子。
