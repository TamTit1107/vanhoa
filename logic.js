const splide = new Splide(".splide");
splide.mount();
const mostReadArticles = [
  { date: "06/12/2026 16:40", category: "Thể thao trong nước",
    title: "Link xem trực tiếp SLNA vs Thanh Hóa, 18h00 ngày 6.12 – V.League 2026/27", url: "#" },
  { date: "06/12/2026 07:41", category: "Thể thao trong nước",
    title: "Bảng tổng sắp mới nhất tại Đại hội Thể thao toàn quốc 2026: Cuộc đua dần đến hồi kết", url: "#" },
  { date: "06/12/2026 07:11", category: "Thị trường",
    title: "Tỉ giá USD hôm nay 6.12.2026: Đồng USD tăng tuần thứ sáu liên tiếp", url: "#" },
  // ... thêm các bài 4–7
];

const list = document.querySelector("#tin-doc-nhieu");
const template = document.querySelector("#tin-doc-nhieu-template");

if (list && template) {
  mostReadArticles.slice(0, 7).forEach((article, index) => {
    const row = template.content.firstElementChild.cloneNode(true);

    row.querySelector("[data-rank]").textContent = index + 1;
    row.querySelector("[data-date]").textContent = article.date;
    row.querySelector("[data-category]").textContent = article.category;

    const title = row.querySelector("[data-title]");
    title.textContent = article.title;
    title.href = article.url;

    list.appendChild(row);
  });

  
}


