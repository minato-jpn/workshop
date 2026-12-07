---
theme: default
title: 復習：Next.js のデータフェッチ
info: |
  フロントエンド勉強会 第1回の復習
transition: slide-left
routerMode: hash
mdc: true
class: text-center
layout: cover
---

# 第1回の復習

Next.js のデータフェッチ

---

# Server Component とは

**サーバーで実行し、結果だけをブラウザに送る**

```mermaid {scale: 0.9}
flowchart LR
  subgraph server[サーバー]
    A[データを取得する] --> B[コンポーネントを実行する]
  end
  subgraph browser[ブラウザ]
    C[結果を表示する]
  end
  B -- 実行結果だけを送る --> C
```

- DB や API に直接アクセスできる
- 取得が終わるまで描画できない（`Suspense` で待機表示）
- クリックや `useState` は使えない
- App Router では標準

---

# Server Component の例

サーバーで実行するコード

```tsx
export default async function ProductTitle() {
  const res = await fetch('https://dummyjson.com/products/1')
  const product = await res.json()
  return <h1>{product.title}</h1>
}
```

ブラウザに届く中身（HTML で表した場合）

```html
<h1>Essence Mascara Lash Princess</h1>
```

`fetch` の処理は届かず、結果の文字だけが届く

---

# Server Component にできないこと

**ブラウザで動かないので、次の3つはできない**

| できないこと | 例 |
|---|---|
| ブラウザのイベントを処理する | `onClick`、`onChange` |
| 画面の状態を持って更新する | `useState`、`useEffect` |
| ブラウザの機能を使う | `window`、`localStorage` |

必要な部分は、`'use client'` を付けた Client Component にする

フォームの送信は、Server Component のままでできる

---

# コロケーション

**データを使うコンポーネントが、自分で取得する**

```tsx
// ❌ ページで取得して、props で渡していく
<ProductList products={products} />

// ✅ id だけ渡して、中身は Card が取得する
const Card = async ({ id }: { id: number }) => {
  const product = await getProduct(id)
  return <ProductCard product={product} />
}
```

- props のバケツリレーがなくなる
- 表示する項目を変えるとき、ページを直さなくてよい

---

# Request Memoization

**1回のリクエスト内で、同じ取得は1回だけ実行される**

- コロケーションで同じ取得が重なっても、通信は増えない
- `fetch`：同じ URL・同じオプションなら自動
- DB の直接アクセス：`React.cache` で包む
- id や条件が違う取得は、まとまらない

```ts
import 'server-only' // クライアントから import するとビルドエラー
import { cache } from 'react'

export const getProductIds = cache(async () => {
  // SELECT id FROM products ...
})
```

---
layout: two-cols-header
layoutClass: gap-x-6
---

# 並行データフェッチと DataLoader

::left::

### 待ち時間を減らす：並行

- 兄弟のコンポーネントは並行になる
- 親子は直列 → 先に取得を始める（preload）

```tsx
preloadProducts() // await しない
const product = await getProduct(id)
```

::right::

### 回数を減らす：DataLoader

- カードごとの取得（N+1）を1回にまとめる
- リクエストごとに作る（共有しない）

```ts
const getLoader = cache(
  () => new DataLoader(getProductsByIds)
)

const getProduct = (id: number) =>
  getLoader().load(id)
```

---

# サーバーファンクション

**ブラウザから呼び出せる、サーバー側の関数**

```ts
'use server'

export async function searchProducts(_prev: Product[], formData: FormData) {
  const query = String(formData.get('query'))
  const res = await fetch(`https://dummyjson.com/products/search?q=${encodeURIComponent(query)}`)
  const { products } = await res.json()
  return products as Product[]
}
```

ファイルの先頭に `'use server'` を書く

---
layout: two-cols-header
layoutClass: gap-x-6
---

# 公開する関数と、公開しない関数

**`'use server'` のファイルで export すると、公開 API になる**

::left::

### 公開しない

```ts
// data.ts
import 'server-only'

export async function deleteFromDb(
  id: number
) {
  // DB から削除
}
```

Client Component から import すると、ビルドエラー

::right::

### 公開する

```ts
// actions.ts
'use server'
import { deleteFromDb } from './data'

export async function deleteProduct(
  id: number
) {
  // 権限と入力を確認してから
  await deleteFromDb(id)
}
```

ブラウザから呼べるのは、こちらだけ

---

# サーバーファンクションの仕組み

**関数を呼ぶと、裏で POST リクエストになる**

```mermaid {scale: 0.55}
sequenceDiagram
  participant B as ブラウザ
  participant S as サーバー
  B->>S: POST（Next-Action に関数の ID、本文に引数）
  S->>S: 関数を実行する
  S-->>B: 戻り値
```

- ブラウザに届くのは、関数のコードではなく ID
- 引数と戻り値は、通信で送れる値にする

---

# サーバーファンクションの注意点

**誰でも呼べる API と同じように扱う**

```ts
'use server'

export async function deleteProduct(id: number) {
  const user = await getCurrentUser()
  if (!user?.isAdmin) throw new Error('権限がありません') // 認可
  if (!Number.isInteger(id)) throw new Error('不正な入力です') // 入力の確認
  await db.product.delete({ where: { id } })
}
```

- 画面にボタンがなくても、直接呼び出せる
- 型を書いても、実行時の値は保証されない
- 順番に実行されるので、大量の取得には向かない

---
layout: two-cols-header
layoutClass: gap-x-6
---

# Server Action でデータを更新する

**呼び方は、大きく2種類**

::left::

### サーバー側

```ts
'use server'

export async function addProduct(
  formData: FormData
) {
  // 追加して revalidatePath()
}

export async function deleteProduct(
  id: number
) {
  // 削除して revalidatePath()
}
```

::right::

### HTML の標準機能（フォーム）

```tsx
<form action={addProduct}>
  <input name="name" />
  <button>追加</button>
</form>
```

### ブラウザのイベント

```tsx
// 'use client' が必要（onChange なども同じ）
<button onClick={() => deleteProduct(id)}>
  削除
</button>
```

---
layout: two-cols-header
layoutClass: gap-x-6
---

# 実行後の画面の更新

**`revalidatePath()` で、画面を作り直す**

::left::

```ts
'use server'
import { revalidatePath } from 'next/cache'

export async function deleteProduct(
  id: number
) {
  // 権限の確認（省略）
  await db.product.delete({
    where: { id },
  })
  revalidatePath('/products')
}
```

GET の追加はなく、1往復で終わる

::right::

```mermaid {scale: 0.55}
sequenceDiagram
  participant B as ブラウザ
  participant S as サーバー
  B->>S: POST
  S->>S: DB を変更する
  S->>S: 画面を作り直す
  S-->>B: 戻り値と新しい画面
```

---

# 戻り値で画面を書き換える

**削除した id を受け取り、手元の一覧から外す**

```tsx
'use client'
import { useState } from 'react'
import { deleteProduct } from './actions' // 削除した id を return する

export function ProductList({ initialItems }: { initialItems: Product[] }) {
  const [items, setItems] = useState(initialItems) // ブラウザが一覧を持つ

  const handleDelete = async (id: number) => {
    const deletedId = await deleteProduct(id) // 戻り値を受け取る
    setItems((prev) => prev.filter((item) => item.id !== deletedId))
  }

  return items.map((item) => (
    <button key={item.id} onClick={() => handleDelete(item.id)}>
      {item.name} を削除
    </button>
  ))
}
```

---

# 画面の更新の使い分け

**表示しているデータを、誰が持っているか**

| 持っている場所 | 更新の方法 |
|---|---|
| Server Component | `revalidatePath()` |
| ブラウザ（`useState`） | 戻り値を受け取って書き換える |

消した商品の詳細ページにいる場合は、一覧へ移動する

```ts
await db.product.delete({ where: { id } })
revalidatePath('/products')
redirect('/products')
```

---

# ユーザー操作

**検索など、操作に応じて画面の一部を取り直すときは `useActionState`**

```tsx
'use client'
import { useActionState } from 'react'
import { searchProducts } from './search-products'

export function Search() {
  const [products, action, isPending] = useActionState(searchProducts, [])
  return (
    <form action={action}>
      <input name="query" />
      <button disabled={isPending}>検索</button>
      <ul>{products.map((p) => <li key={p.id}>{p.title}</li>)}</ul>
    </form>
  )
}
```

URL の共有やリロード復元が必要なら、状態を URL に持つ

---

# useState と useActionState

**違いは、次の画面の値をどこで計算するか**

| 使うもの | 計算する場所 |
|---|---|
| `useState` | ブラウザ |
| `useActionState` + Server Function | サーバー（戻り値が次の値） |

`useActionState` にブラウザの関数を渡すと、ブラウザで計算する

```tsx
const [count, action] = useActionState((prev: number) => prev + 1, 0)
```
