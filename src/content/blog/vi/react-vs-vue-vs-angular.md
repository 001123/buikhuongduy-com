---
title: "So sánh React, Vue và Angular cuối 2026: chọn framework khi đã có AI"
seoTitle: "So sánh React, Vue, Angular 2026: nên chọn cái nào?"
description: "So sánh React 19.3, Vue 3.5 (và 3.6 RC), Angular 22 bằng cùng một component đã build và đo bundle. Lợi thế của từng framework, số liệu AI agent viết code trên mỗi bên, và cách dùng AI để so sánh ngay trên bài toán của bạn."
pubDate: 2026-12-22T17:30:00+07:00
category: react
tags: [react, vue, angular, ai, agents, comparison]
---

:::tldr
- Bản stable mới nhất ngày 22/12/2026: **React 19.3.1**, **Vue 3.5.48**, **Angular 22.3.4**. Vue 3.6 với Vapor Mode vẫn là RC.
- **React** mạnh ở hệ sinh thái, Server Components và việc dùng chung kiến thức với React Native. Đổi lại bạn phải tự chọn nhiều thứ.
- **Vue** ít code và bundle nhỏ nhất trong ba bản mình build: 25.5 kB JS gzip, so với 35.9 kB của Angular và 67.5 kB của React.
- **Angular** có sẵn router, form, HTTP, DI, test. Mỗi major giờ được support 24 tháng. Hợp với team lớn và app sống lâu.
- Trong hai benchmark AI mình đọc, một bài cho thấy Angular tốn hơn Nuxt và Next.js, bài kia thấy Angular và React gần như ngang nhau. Chưa đủ để chọn framework chỉ vì AI.
- Cái AI đổi nhiều nhất là **cách so sánh**: nhờ agent dựng cùng một màn hình trên cả ba, rồi tự đo và đọc diff.
:::

Mình đã đi làm với cả ba. Angular với Cordova cho một app bán hàng, Vue cho trình quản lý quảng cáo kéo thả ở Hello Health, còn React và Next.js thì theo mình tới giờ. Vì vậy câu "nên học cái nào" mình trả lời hơi chậm: nó tùy vào team và sản phẩm.

Cuối 2026 câu hỏi này có thêm một vế mới. Khi agent viết phần lớn code, chọn framework còn quan trọng như trước không?

Để có số thật, mình nhờ agent dựng cùng một component trên cả ba bản mới nhất, build production, chạy thử trong Chromium rồi đo bundle.

## Phiên bản mới nhất tới ngày 22/12/2026

| | React | Vue | Angular |
| --- | --- | --- | --- |
| Bản stable | 19.3.1 (14/10/2026) | 3.5.48 (18/12/2026) | 22.3.4 (17/12/2026) |
| Bản sắp tới | canary | 3.6.0-rc.20 | 22.4.0-next.2 |
| Bản chất | Thư viện UI | Framework, dùng dần từng phần | Framework đầy đủ |
| Viết UI bằng | JSX | Template trong file `.vue` (có hỗ trợ JSX) | Template HTML |
| Cập nhật UI | Render lại component, so Virtual DOM | Reactivity + Virtual DOM | Signals + OnPush |
| Router, form, HTTP | Tự chọn | Router và Pinia chính thức, còn lại tự chọn | Có sẵn |
| Framework full-stack hay đi kèm | Next.js 16 | Nuxt 4 | Angular SSR |

Số phiên bản lấy thẳng từ npm. Nếu bạn đọc bài này sau vài tháng, hãy chạy `npm view react version` (tương tự với `vue`, `@angular/core`) để kiểm tra lại.

## Cùng một ô tìm kiếm, viết ba lần

Component này có một input, một danh sách lọc theo input và số kết quả. Nhỏ thôi, nhưng đủ thấy tính cách từng bên.

React: state là một biến, mỗi lần gõ thì cả function chạy lại.

```tsx
import { useState } from 'react';

const products = ['Keyboard', 'Mouse', 'Monitor', 'Webcam'];

export default function App() {
  const [query, setQuery] = useState('');
  const visible = products.filter((name) =>
    name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <input
        aria-label="Search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p>{visible.length} results</p>
      <ul>
        {visible.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </>
  );
}
```

Vue: `computed` tự biết nó phụ thuộc vào `query`. `v-model` lo phần nối input với state.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue';

const products = ['Keyboard', 'Mouse', 'Monitor', 'Webcam'];

const query = ref('');
const visible = computed(() =>
  products.filter((name) =>
    name.toLowerCase().includes(query.value.toLowerCase()),
  ),
);
</script>

<template>
  <input v-model="query" aria-label="Search" />
  <p>{{ visible.length }} results</p>
  <ul>
    <li v-for="name in visible" :key="name">{{ name }}</li>
  </ul>
</template>
```

Angular 22: signal, control flow `@for` ngay trong template và Signal Forms, vốn đã stable từ bản 22.

```ts
import { Component, computed, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';

const products = ['Keyboard', 'Mouse', 'Monitor', 'Webcam'];

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: `
    <input [formField]="search.query" aria-label="Search" />
    <p>{{ visible().length }} results</p>
    <ul>
      @for (name of visible(); track name) {
        <li>{{ name }}</li>
      }
    </ul>
  `,
})
export class App {
  protected readonly model = signal({ query: '' });
  protected readonly search = form(this.model);
  protected readonly visible = computed(() =>
    products.filter((name) =>
      name.toLowerCase().includes(this.model().query.toLowerCase()),
    ),
  );
}
```

Nếu bạn rời Angular từ thời `NgModule` và `zone.js`, đoạn trên chắc trông khá lạ. Project mới tạo bằng `ng new` không còn cài `zone.js`, và component mặc định là `OnPush`.

### Bundle đo được

| Bản build | JS gzip |
| --- | --- |
| Vue 3.6.0-rc.20, chỉ dùng Vapor | 19.7 kB |
| Vue 3.5.48 | 25.5 kB |
| Angular 22.3.4, input thường | 35.9 kB |
| Angular 22.3.4, có Signal Forms | 58.3 kB |
| React 19.3.1 | 67.5 kB |

Mình build bằng template mặc định của `create-vite` và `ng new`, bỏ router khỏi Angular, rồi nén các file JS bằng `gzip -9`. Đây là chi phí ban đầu của một app tí hon. App thật còn có router, thư viện UI, code của chính bạn, nên đừng lấy bảng này suy ra app lớn sẽ nhanh hay chậm.

## React: hệ sinh thái rộng nhất, và nhiều quyết định nhất

React có lợi thế ở những thứ nằm quanh nó. Cần date picker, editor, chart hay bảng dữ liệu, bạn thường có vài lựa chọn tốt để so. Trong [State of JavaScript 2025](https://www.infoq.com/news/2026/03/state-of-js-survey-2025), 83.6% người trả lời dùng React, dù khảo sát cũng ghi nhận nhiều lời than phiền về nó.

Những điểm khiến mình vẫn chọn React:

- **Server Components** qua Next.js: component chạy trên server, đọc data trực tiếp và không gửi code của nó xuống trình duyệt.
- **React Compiler 1.0** tự memo lúc build, bớt hẳn `useMemo` và `useCallback`. Mình đã viết riêng [một bài về nó](/blog/react-compiler/).
- Bản 19.3 đưa `<ViewTransition>` và Fragment ref lên stable. Chi tiết ở [bài React 19.3](/blog/react-19-3/).
- Team làm cả web lẫn mobile có thể mang kiến thức sang React Native.

Giá phải trả là sự tự do. Hai codebase React có thể khác nhau hoàn toàn về router, state, form và cách fetch data. Team không thống nhất từ đầu thì vài năm sau rất khó dọn.

## Vue: ít nghi thức, dễ đọc

Vue là bản mình thấy dễ đọc nhất trong ba đoạn code trên. Template gần với HTML, dependency được theo dõi tự động, không phải khai báo mảng dependency. Người mới vào team đọc file `.vue` là thấy đủ logic, markup và style của một component.

Nó cũng hợp với việc đưa vào từng phần. Bạn có thể gắn Vue vào một trang server-render có sẵn, rồi mở rộng dần. Khi cần SSR và routing theo file thì có Nuxt.

Thứ đáng chờ là **Vapor Mode** trong Vue 3.6. Component được compile thẳng thành thao tác DOM, bỏ Virtual DOM. Bạn bật cho từng component bằng một thuộc tính:

```vue
<script setup vapor lang="ts">
```

Trong bản đo của mình, app chỉ dùng Vapor nhỏ hơn Vue 3.5 khoảng 23%. Tính năng này vẫn ở RC, chưa hỗ trợ Options API hay `v-memo` ([release note RC 1](https://newreleases.io/project/github/vuejs/core/release/v3.6.0-rc.1)). Mình sẽ thử ở project phụ, còn production thì giữ 3.5.

Điểm yếu của Vue là số thư viện và số ứng viên thường ít hơn React. Trước khi chốt, hãy kiểm tra những thư viện bạn bắt buộc phải có.

## Angular: quyết định sẵn cho cả team

Angular bây giờ gọn hơn nhiều so với hồi mình làm Cordova. Signals thay phần lớn việc phải nhớ khi nào UI cập nhật, và boilerplate `NgModule` không còn là mặc định.

Lợi thế lớn nhất vẫn là sự thống nhất. Router, form, HTTP client, dependency injection và công cụ test đi cùng một bộ, nâng cấp cùng nhau bằng `ng update`. Dev chuyển từ dự án Angular này sang dự án khác sẽ gặp lại cấu trúc quen.

Bản 22 còn đổi lịch phát hành. Major ra mỗi 12 tháng thay vì 6, và [mỗi major được support 24 tháng](https://angular.dev/reference/releases). Angular 22 được vá tới tháng 6/2028. Với ngân hàng, bảo hiểm hay hệ thống nội bộ chạy nhiều năm, đây là lý do rất thực tế.

Đổi lại, bạn phải học nhiều khái niệm hơn trước khi làm được việc. Với landing page hoặc MVP nhỏ, Angular thường dư.

## AI làm việc với từng framework ra sao

Có hai benchmark đáng đọc trong quý 4/2026, và chúng không đồng ý hoàn toàn với nhau.

[Nolan Lawson](https://nolanlawson.com/2026/10/28/the-ai-cost-of-javascript-frameworks/) cho Claude Opus 5.5 dựng một app Pokémon trên 12 stack, mỗi stack 5 lần. Đây là median của vài stack liên quan:

| Stack | Chi phí | Thời gian | Số dòng code |
| --- | --- | --- | --- |
| Nuxt (Vue) | $2.82 | 9.0 phút | 1,415 |
| Next.js (React) | $3.14 | 10.9 phút | 1,539 |
| React Router | $3.81 | 12.5 phút | 1,564 |
| Angular | $4.97 | 17.2 phút | 2,009 |

Điểm Lighthouse performance của bốn stack này đều từ 98 trở lên. Riêng Angular có 2 trên 5 lần chạy hỏng khi đo, nên số dòng code của nó tính trên 3 app.

[Angular.love](https://angular.love/angular-vs-react-in-ai-development-which-one-do-ai-agents-build-better) thì cho Claude Sonnet 5 dựng app đặt vé xem phim 30 lần, chia đều cho Angular và React:

- Median của cả hai đều đạt 69/69 tiêu chí.
- Chi phí trung bình gần bằng nhau: $4.19 với Angular, $4.37 với React.
- 6 trên 15 app React còn lỗi TypeScript. Angular không có app nào, vì `ng build` luôn check type.
- Hai app Angular dính vòng lặp vô hạn do `effect()` đọc rồi ghi lại cùng một signal.

Mình thử lại chuyện check type. Cố tình truyền số vào chỗ cần string: `ng build` báo lỗi, `vite build` chạy một mình thì vẫn xanh. Template `create-vite` chặn được lỗi nhờ script `tsc -b && vite build`. Bài học khá rẻ: dù dùng framework nào, hãy bắt agent chạy type check trước khi báo xong.

Cả hai benchmark đều chỉ thử một app nhỏ và một model. Mình không chọn framework chỉ vì chênh nhau hai đô mỗi lần dựng.

### Tài liệu cho agent đã thành một phần của framework

Agent viết sai API mới thường vì kiến thức của nó cũ hơn thư viện. Các bên đang xử lý chuyện này khá nghiêm túc:

- Angular có [MCP server ngay trong CLI](https://angular.dev/ai/mcp): `npx @angular/cli mcp`. Agent tra docs, đọc best practices và chạy build, test qua đó.
- Next.js có [hướng dẫn cho AI agent](https://nextjs.org/docs/app/guides/ai-agents) và [DevTools MCP](https://nextjs.org/docs/app/guides/mcp).
- Nuxt có [MCP server](https://nuxt.com/docs/guide/ai/mcp) để tra docs, module và changelog.

Có đồ chính chủ chưa chắc agent sẽ làm tốt hơn. Chính Nolan Lawson nghi ngờ rằng MCP và skill hiện tại có thể gây hại nhiều hơn lợi. Bạn nên thử có và không có rồi so.

## Chọn framework trước và sau khi có AI

Trước đây, so sánh ba framework cho đàng hoàng tốn rất nhiều công. Bạn đọc docs ba bên, làm ba cái todo app, xem số star, rồi tìm người từng dùng để hỏi. Phần lớn team không có thời gian đó, nên chọn theo thứ đã quen hoặc theo một bài blog. Kể cả bài kiểu này.

Bây giờ phần tốn công nhất gần như biến mất. Ba bản dựng và bảng bundle ở trên được agent làm xong trong vài phút.

| Việc | Trước đây | Có AI |
| --- | --- | --- |
| Tìm hiểu cú pháp | Đọc docs từng bên | Hỏi bằng khái niệm bạn đã biết, rồi mở docs để xác nhận |
| Làm thử | Một todo app, thường chỉ trên một framework | Cùng một màn hình thật trên cả ba |
| So hiệu năng | Dựa vào benchmark của người khác | Tự build và đo với yêu cầu của mình |
| Lệch kinh nghiệm trong team | Mất nhiều tuần làm quen | Agent giải thích code và gợi ý, người vẫn phải review |
| Đổi ý sau này | Viết lại rất đắt | Rẻ hơn ở phần gõ code, vẫn đắt ở test, dữ liệu và rủi ro |

Dòng cuối là chỗ dễ lạc quan quá. AI dịch component từ Vue sang React khá nhanh, nhưng ai đó vẫn phải xác nhận mọi luồng nghiệp vụ còn chạy đúng.

### Prompt mình gợi ý để tự so sánh

Lấy một màn hình khó của chính sản phẩm bạn. Todo app sẽ không lộ ra vấn đề nào.

```text
Dựng màn hình mô tả trong SPEC.md bằng React, Vue và Angular,
mỗi bản một thư mục riêng.

- Kiểm tra bản stable mới nhất trên npm trước khi cài. Không dùng RC.
- Đọc docs chính thức của đúng phiên bản đó, đừng dựa vào trí nhớ.
- Cả ba dùng chung một bộ test Playwright trong /tests. Không sửa test.
- Type check, test và production build phải pass.
- Báo cáo: JS gzip, số dòng code, thư viện phải cài thêm,
  và những chỗ bạn đã phải sửa đi sửa lại.
```

Sau đó đọc cả ba diff. Đoạn nào bạn đọc không hiểu ở ngày đầu thì lúc 2 giờ sáng có sự cố, bạn cũng sẽ không hiểu.

:::advanced
### Giữ phép so sánh công bằng

Kết quả của agent dao động giữa các lần chạy. Một lần chạy mỗi framework chỉ cho bạn cảm giác, chưa cho bạn kết luận. Nếu quyết định này đắt, hãy chạy mỗi bên ít nhất 5 lần rồi lấy median, và ghi luôn những lần thất bại.

Vài thứ nên cố định: cùng model, cùng mức reasoning, cùng spec, cùng design token, session mới cho mỗi lần chạy. Bộ test nên bám vào role và label thay vì class CSS, để cả ba bản dùng chung được. Có thể giấu test tới khi agent làm xong, như cách Angular.love làm, để agent không viết code chỉ để vừa test.

Cũng nên thử thêm vòng thứ hai: đưa cho agent một yêu cầu thay đổi trên code nó vừa viết. Phần lớn đời sống của một app là sửa code cũ, và hai benchmark ở trên đều chỉ đo việc dựng mới.
:::

## Những thứ AI chưa quyết thay bạn được

- Team đang giỏi gì, và ai sẽ trực khi production lỗi.
- Thị trường tuyển dụng ở chỗ bạn.
- Thư viện bắt buộc, ví dụ design system của công ty chỉ có bản React.
- App này sống sáu tháng hay sáu năm.

Agent có thể liệt kê trade-off rất hay, nhưng nó không biết công ty bạn vừa có hai người Angular nghỉ việc.

## Vậy mình chọn gì?

| Tình huống | Mình nghiêng về |
| --- | --- |
| Sản phẩm cần SEO, nhiều data, cần tuyển nhanh | React với Next.js |
| Web và mobile chung một team | React với React Native |
| Team nhỏ, muốn ra sản phẩm nhanh và code dễ đọc | Vue với Nuxt |
| Thêm tương tác vào trang server-render có sẵn | Vue |
| Hệ thống nội bộ lớn, nhiều team, sống nhiều năm | Angular |
| Blog hoặc trang nội dung | Astro, như [trang này](/blog/why-i-chose-astro/) |

Còn nếu team bạn đang chạy ổn với một trong ba, mình khuyên ở lại. Cả ba đều đang được chăm sóc tốt và đang học lẫn nhau. Dùng AI để nâng cấp codebase hiện tại thường lời hơn dùng nó để viết lại từ đầu.

Nguồn: [React 19.3](https://react.dev/blog/2026/09/09/react-19-3), [changelog Vue 3.6](https://github.com/vuejs/core/blob/minor/CHANGELOG.md), [changelog Angular](https://github.com/angular/angular/blob/main/CHANGELOG.md), [tóm tắt Angular 22](https://angular.love/angular-22-key-features-and-changes), [lịch support của Angular](https://angular.dev/reference/releases), cùng hai benchmark đã dẫn trong bài.
