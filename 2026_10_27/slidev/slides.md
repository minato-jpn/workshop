---
theme: default
title: 前回の復習：RSC Payload とバンドル
info: |
  フロントエンド勉強会 2026-10-27
transition: slide-left
routerMode: hash
mdc: true
class: text-center
layout: cover
---

# 前回の復習

サーバーバンドル・クライアントバンドル・RSC Payload

---

# バンドルとバンドラ

- **バンドル**：多数のファイルを、ブラウザ用にまとめた JS・CSS
- **バンドラ**：まとめる道具（webpack、Turbopack など）
- Next.js は、ビルド時にサーバー用とクライアント用に分ける

---

# サーバーバンドル

**ブラウザには送られない**

- Server Component のコード、DB アクセス、API キー
- 実行結果だけが、RSC Payload として送られる

```tsx
// app/page.tsx（Server Component）
import { db } from '@/lib/db'
import { LikeButton } from './LikeButton'

export default async function Page() {
  const likes = await db.like.count() // サーバーだけで実行
  return (
    <div>
      <h1>Posts</h1>
      <LikeButton initialLikes={likes} />
    </div>
  )
}
```

---

# クライアントバンドル

`"use client"` のコードだけが、JS ファイルとして送られる

一度ダウンロードすれば、ブラウザにキャッシュされる

```tsx
// app/LikeButton.tsx（Client Component）
'use client'
import { useState } from 'react'

export function LikeButton({ initialLikes }: { initialLikes: number }) {
  const [likes, setLikes] = useState(initialLikes)
  return <button onClick={() => setLikes(likes + 1)}>♥ {likes}</button>
}
```

ビルド後は、このコードが JS ファイルになってブラウザへ送られる

```text
/_next/static/chunks/123-9c1b.js   ← LikeButton と React のコード
```

---

# RSC Payload

サーバーの実行結果。`?_rsc=` のレスポンスで見える（簡略版）

```text
0:["$","div",null,{"children":[
  ["$","h1",null,{"children":"Posts"}],
  ["$","$L1",null,{"initialLikes":3}]]}]
1:I["app/LikeButton.js",["chunks/123.js"],"LikeButton"]
```

- `h1`：Server Component の実行結果
- `$L1`・`initialLikes`・`1:I[...]`：Client Component の置き場所、props、JS への参照

---

# RSC を使うか、使わないか

| | 使わない（Client で取得） | 使う（Server Component） |
|---|---|---|
| コード | コンポーネントの JS を送る | 送らない |
| データ | JSON を送る | 実行結果（RSC Payload）を送る |
| 大きくなる時 | ライブラリが大きい | 結果が大きい |

---

# 画面遷移のとき

- **最初の1回**：HTML、JS・CSS（バンドル）、RSC Payload
- **以降**：遷移のたびに RSC Payload が届く（バンドルはキャッシュ済み）
- 量は結果の大きさ次第：長いリストや大きな props は重くなる
- React が、変わった部分だけを更新する
