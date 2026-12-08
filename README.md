# PLUMBING CONNECT — bản thử lối chơi (bước 1 + 2)

Ngày 2026-12-08. Làm theo yêu cầu "tham khảo cách chơi và đồ họa" (video bản gốc Canal Control).

- Bố cục logic 228×284 (bộ ống 24 px, Khue chọn phương án B ngày 2026-12-08): thanh trên (Score, Level, N More) · bàn 8×8 ô 24 px · cột phải (4 ống chờ, ống hiện tại ở dưới cùng; giọt nước; đồng hồ áp lực) · thanh dưới (Tạm dừng, giữ FAST).
- Nước chảy dần theo đường tâm ống, từng pixel (src/view/art.ts `waterPixels`, src/core/game.ts `advance`).
- Lõi `src/core/` thuần TypeScript, bước cố định 50 ms, có seed. Test: `npx vitest run`.
- Đồ họa tự vẽ bằng mã (không dùng file hình của Nokia). 5 bộ nền: xanh, hồng, xám, cỏ, đất.

## Còn lệch so với kế hoạch / chưa đối chiếu
- Lớp hiển thị dùng Canvas 2D thuần, chưa đặt trong Phaser 4 (ADR chọn Phaser). Lõi không phụ thuộc lớp hiển thị nên ghép vào Phaser ở G5 không phải viết lại lõi.
- Thông số nhịp trong `src/core/config.ts` (chờ 15 s, 3,2 s/ô ở màn 1, số ống 5/7/9…) ước lượng từ video, CHƯA đối chiếu `docs/spec/mo-hinh-thoi-gian.md`. Luật điểm là TẠM.
- Sinh màn, chọn ống ngẫu nhiên: tạm, chưa theo thuật toán gốc.

Chạy: `npm ci && npx vite` · Build: `npx vite build` · Demo chụp ảnh: `?seed=5&demo=520`.

## Web app (iPhone)
Bản chơi: https://khuetd1501.github.io/plumbing-connect/ — mở bằng Safari, bấm Chia sẻ → "Thêm vào MH chính".
Thư mục `docs/` là bản build mà GitHub Pages phục vụ. Cập nhật: `npm ci && npx vite build` rồi commit `docs/`.
