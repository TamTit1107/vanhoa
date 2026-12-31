const express = require("express");
const pool = require("./config/db");
const app = express();
app.use(express.json());

const soLuongViTri = {
    slide: 4,
    duoi_slide: 4,

    chinh_tri_lon: 1,
    chinh_tri_nho: 3,

    van_hoa_lon: 1,
    van_hoa_nho: 4,

    the_thao_lon: 1,
    the_thao_nho: 4,

    du_lich_lon: 1,
    du_lich_nho: 4
};

const path = require("path");

["index.html", "chuyenmuc.html", "quantri.html", "vietbai.html", "logic.js", "output.css"]
    .forEach((file) => {
        app.get("/" + file, (req, res) => {
            res.sendFile(path.join(__dirname, "..", file));
        });
    });

function taoSlug(text) {
    return text
        .replace(/[đĐ]/g, "d")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}


app.get("/api/ping", (req,res)=>{
    res.json({ok:true,ten: "Báo lá cải"});
});

app.get("/api/db-check", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT current_database() AS database_name"
        );

        res.json({
            ok: true,
            message: "Kết nối PostgreSQL thành công",
            database: result.rows[0].database_name
        });

    } catch (error) {
        console.error("Lỗi Database:", error.message);

        res.status(500).json({
            ok: false,
            message: "Không thể kết nối Database"
        });
    }
});

app.get("/api/chuyen-muc", async (req, res) => {
    console.log("===== API GET DANH SÁCH CHUYÊN MỤC =====");

    try {
        const result = await pool.query(
            `SELECT
                ma_chuyen_muc,
                ten_chuyen_muc,
                slug,
                ma_chuyen_muc_cha
             FROM chuyen_muc
             ORDER BY ma_chuyen_muc ASC`
        );

        console.log("SỐ CHUYÊN MỤC:", result.rows.length);
        console.log("DỮ LIỆU:", result.rows);

        return res.status(200).json({
            ok: true,
            data: result.rows
        });

    } catch (error) {
        console.error("Lỗi lấy chuyên mục:", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể lấy danh sách chuyên mục"
        });
    }
});


 //Lấy chi tiết chuyên mục theo ID

app.get("/api/chuyen-muc/:id", async (req, res) => {
    console.log("=== ĐÃ CHẠY API GET CHUYÊN MỤC ===");
    console.log("URL:", req.originalUrl);
    console.log("ID nhận được:", req.params.id);

    try {
        const rawId = req.params.id;

        // Kiểm tra ID phải là số nguyên dương
        if (!/^[0-9]+$/.test(rawId) || Number(rawId) <= 0) {
            return res.status(400).json({
                ok: false,
                message: "Mã chuyên mục không hợp lệ"
            });
        }

        const id = Number(rawId);

        const result = await pool.query(
            `SELECT
                ma_chuyen_muc,
                ten_chuyen_muc,
                slug,
                ma_chuyen_muc_cha
             FROM chuyen_muc
             WHERE ma_chuyen_muc = $1`,
            [id]
        );

        // Không tìm thấy chuyên mục
        if (result.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy chuyên mục"
            });
        }

        return res.status(200).json({
            ok: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Lỗi GET chuyên mục:", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể lấy chi tiết chuyên mục"
        });
    }
});


app.put("/api/chuyen-muc/:id", async (req, res) => {
    try {
        console.log("===== PUT CHUYÊN MỤC =====");

        const rawId = req.params.id;

        if (!/^[0-9]+$/.test(rawId) || Number(rawId) <= 0) {
            return res.status(400).json({
                ok: false,
                message: "Mã chuyên mục không hợp lệ"
            });
        }

        const id = Number(rawId);

        const { ten_chuyen_muc } = req.body;
        const body = req.body || {};

        const current = await pool.query(
            `SELECT *
             FROM chuyen_muc
             WHERE ma_chuyen_muc = $1`,
            [id]
        );

        if (current.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy chuyên mục"
            });
        }

        if (
            typeof ten_chuyen_muc !== "string" ||
            !ten_chuyen_muc.trim()
        ) {
            return res.status(400).json({
                ok: false,
                message: "Vui lòng nhập tên chuyên mục"
            });
        }

        const ten = ten_chuyen_muc.trim();
        const slug = taoSlug(ten);

        let maChuyenMucCha =
            current.rows[0].ma_chuyen_muc_cha;

        if (Object.hasOwn(body, "ma_chuyen_muc_cha")) {
            const parentInput = body.ma_chuyen_muc_cha;

            if (
                parentInput === null ||
                parentInput === ""
            ) {
                maChuyenMucCha = null;
            } else {
                maChuyenMucCha = Number(parentInput);

                if (
                    !Number.isSafeInteger(maChuyenMucCha) ||
                    maChuyenMucCha <= 0
                ) {
                    return res.status(400).json({
                        ok: false,
                        message: "Mã chuyên mục cha không hợp lệ"
                    });
                }

                if (maChuyenMucCha === id) {
                    return res.status(400).json({
                        ok: false,
                        message: "Không thể chọn chính chuyên mục làm cha"
                    });
                }

                const parent = await pool.query(
                    `SELECT ma_chuyen_muc
                     FROM chuyen_muc
                     WHERE ma_chuyen_muc = $1`,
                    [maChuyenMucCha]
                );

                if (parent.rows.length === 0) {
                    return res.status(404).json({
                        ok: false,
                        message: "Không tìm thấy chuyên mục cha"
                    });
                }
            }
        }

        const check = await pool.query(
            `SELECT ma_chuyen_muc, ten_chuyen_muc, slug
             FROM chuyen_muc
             WHERE (
                LOWER(ten_chuyen_muc) = LOWER($1)
                OR slug = $2
             )
             AND ma_chuyen_muc <> $3`,
            [ten, slug, id]
        );

        if (check.rows.length > 0) {
            return res.status(409).json({
                ok: false,
                message: "Tên hoặc slug chuyên mục đã tồn tại",
                data: check.rows
            });
        }

        const result = await pool.query(
            `UPDATE chuyen_muc
             SET
                ten_chuyen_muc = $1,
                slug = $2,
                ma_chuyen_muc_cha = $3
             WHERE ma_chuyen_muc = $4
             RETURNING *`,
            [ten, slug, maChuyenMucCha, id]
        );

        return res.status(200).json({
            ok: true,
            message: "Cập nhật chuyên mục thành công",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("LỖI CẬP NHẬT CHUYÊN MỤC:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                ok: false,
                message: "Tên hoặc slug chuyên mục đã tồn tại"
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                ok: false,
                message: "Chuyên mục cha không hợp lệ"
            });
        }

        return res.status(500).json({
            ok: false,
            message: "Không thể cập nhật chuyên mục",
            error: error.message
        });
    }
});



app.post("/api/chuyen-muc", async (req, res) => {
    try {
        console.log("===== TEST POST CHUYEN MUC PHIEN BAN MOI =====");
        console.log(">>> POST CHUYÊN MỤC ĐÃ ĐƯỢC GỌI");
        console.log("BODY NHẬN ĐƯỢC:", req.body);
        const { ten_chuyen_muc, ma_chuyen_muc_cha } = req.body;

        if (!ten_chuyen_muc || !ten_chuyen_muc.trim()) {
            return res.status(400).json({
                ok: false,
                message: "Vui lòng nhập tên chuyên mục"
            });
        }

        const ten = ten_chuyen_muc.trim();
        const slug = taoSlug(ten);

        let maChuyenMucCha = null;

        if (
            ma_chuyen_muc_cha !== undefined &&
            ma_chuyen_muc_cha !== null &&
            ma_chuyen_muc_cha !== ""
        ) {
            maChuyenMucCha = Number(ma_chuyen_muc_cha);

            if (
                !Number.isInteger(maChuyenMucCha) ||
                maChuyenMucCha <= 0
            ) {
                return res.status(400).json({
                    ok: false,
                    message: "Mã chuyên mục cha không hợp lệ"
                });
            }

            const parent = await pool.query(
                `SELECT ma_chuyen_muc
                 FROM chuyen_muc
                 WHERE ma_chuyen_muc = $1`,
                [maChuyenMucCha]
            );

            if (parent.rows.length === 0) {
                return res.status(404).json({
                    ok: false,
                    message: "Không tìm thấy chuyên mục cha"
                });
            }
        }
        
        console.log("=== BAT DAU KIEM TRA TRUNG ===");
        console.log("TEN:", ten); 
        console.log("SLUG:", slug);

        const check = await pool.query(
            `SELECT ma_chuyen_muc, ten_chuyen_muc, slug
             FROM chuyen_muc
            WHERE LOWER(ten_chuyen_muc) = LOWER($1)
                OR slug = $2`,
            [ten, slug]
        );

        console.log("KET QUA KIEM TRA:", check.rows);

        if (check.rows.length > 0) {
            console.log("PHAT HIEN CHUYEN MUC BI TRUNG!");

            return res.status(409).json({
                ok: false,
               message: "CHUYEN_MUC_DA_TON_TAI",
                data: check.rows
            });
        }

console.log("KHONG TRUNG - BAT DAU INSERT");


        if (check.rows.length > 0) {
            return res.status(409).json({
                ok: false,
                message: "Tên hoặc slug chuyên mục đã tồn tại"
            });
        }

        const result = await pool.query(
            `INSERT INTO chuyen_muc
                (ten_chuyen_muc, slug, ma_chuyen_muc_cha)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [ten, slug, maChuyenMucCha]
        );

        return res.status(201).json({
            ok: true,
            message: "Thêm chuyên mục thành công",
            data: result.rows[0]
        });

    } catch (error) {
    console.error("LỖI THÊM CHUYÊN MỤC:", error);
    console.log("ERROR CODE:", error.code);
    console.log("ERROR DETAIL:", error.detail);
    console.log("ERROR CONSTRAINT:", error.constraint);

    if (error.code === "23505") {
        return res.status(409).json({
            ok: false,
            message: "Tên hoặc slug chuyên mục đã tồn tại",
            detail: error.detail
        });
    }

    if (error.code === "23503") {
        return res.status(400).json({
            ok: false,
            message: "Chuyên mục cha không tồn tại",
            detail: error.detail
        });
    }

    return res.status(500).json({
        ok: false,
        message: "Không thể thêm chuyên mục",
        error: error.message
        });
    }
});


app.delete("/api/chuyen-muc/:id", async (req, res) => {
    try {
        console.log("===== DELETE CHUYÊN MỤC =====");

        const rawId = req.params.id;

        if (!/^[0-9]+$/.test(rawId) || Number(rawId) <= 0) {
            return res.status(400).json({
                ok: false,
                message: "Mã chuyên mục không hợp lệ"
            });
        }

        const id = Number(rawId);

        const current = await pool.query(
            `SELECT *
             FROM chuyen_muc
             WHERE ma_chuyen_muc = $1`,
            [id]
        );

        if (current.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy chuyên mục"
            });
        }

        const articles = await pool.query(
            `SELECT ma_bai_viet
             FROM bai_viet
             WHERE ma_chuyen_muc = $1
             LIMIT 1`,
            [id]
        );

        if (articles.rows.length > 0) {
            return res.status(409).json({
                ok: false,
                message: "Không thể xóa vì chuyên mục đang có bài viết"
            });
        }

        const children = await pool.query(
            `SELECT ma_chuyen_muc
             FROM chuyen_muc
             WHERE ma_chuyen_muc_cha = $1
             LIMIT 1`,
            [id]
        );

        if (children.rows.length > 0) {
            return res.status(409).json({
                ok: false,
                message: "Không thể xóa vì chuyên mục đang có chuyên mục con"
            });
        }

        const result = await pool.query(
            `DELETE FROM chuyen_muc
             WHERE ma_chuyen_muc = $1
             RETURNING *`,
            [id]
        );

        return res.status(200).json({
            ok: true,
            message: "Xóa chuyên mục thành công",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("LỖI XÓA CHUYÊN MỤC:", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể xóa chuyên mục",
            error: error.message
        });
    }
});

        // lấy bài viết hiển thị trên trang chủ
        app.get("/api/trang-chu", async (req, res) => {
            try {

                const result = await pool.query(
                    `SELECT DISTINCT ON (bv.vi_tri, bv.thu_tu)
                        bv.ma_bai_viet,
                        bv.tieu_de,
                        bv.slug,
                        bv.tom_tat,
                        bv.anh_dai_dien,
                        bv.ma_chuyen_muc,
                        cm.ten_chuyen_muc,
                        bv.trang_thai,
                        bv.vi_tri,
                        bv.thu_tu,
                        bv.ngay_dang,
                        bv.ngay_cap_nhat

                    FROM bai_viet bv

                    JOIN chuyen_muc cm
                        ON bv.ma_chuyen_muc = cm.ma_chuyen_muc

                    WHERE bv.trang_thai = 'da_dang'
                        AND bv.vi_tri IS NOT NULL
                        AND bv.thu_tu IS NOT NULL
                        AND bv.thu_tu > 0

                    ORDER BY
                        bv.vi_tri ASC,
                        bv.thu_tu ASC,
                        COALESCE(bv.ngay_cap_nhat, bv.ngay_tao) DESC,
                        bv.ma_bai_viet DESC`
                );
                const danhSach = result.rows.filter((bai) => {
                    return (
                        Object.hasOwn(soLuongViTri, bai.vi_tri) &&
                        bai.thu_tu <= soLuongViTri[bai.vi_tri]
                    );
                });

                return res.status(200).json({
                    ok: true,
                    total: danhSach.length,
                    data: danhSach
                });

            } catch (error) {

                console.error("Lỗi lấy bài viết trang chủ:", error);

                return res.status(500).json({
                    ok: false,
                    message: "Không thể lấy bài viết trang chủ"
                });
            }
        });

app.get("/api/bai-viet", async (req, res) => {
    try {
        const page = Math.max(
            parseInt(req.query.page) || 1, 1
        );

        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 10, 1),
            100
        );

        const offset = (page - 1) * limit;

        const q = (req.query.q || "").trim();
        const trangThai = (req.query.trang_thai || "").trim();
        const maChuyenMuc = req.query.ma_chuyen_muc;

        const conditions = [];
        const params = [];

        if (q) {
            params.push(`%${q}%`);
            conditions.push(
                `bv.tieu_de ILIKE $${params.length}`
            );
        }

        if (maChuyenMuc !== undefined && maChuyenMuc !== "") {
            const categoryId = Number(maChuyenMuc);

            if (!Number.isInteger(categoryId) || categoryId <= 0) {
                return res.status(400).json({
                    ok: false,
                    message: "Mã chuyên mục không hợp lệ"
                });
            }

            params.push(categoryId);
            conditions.push(
                `bv.ma_chuyen_muc = $${params.length}`
            );
        }

        if (trangThai) {
            params.push(trangThai);
            conditions.push(
                `bv.trang_thai = $${params.length}`
            );
        }

        if (req.query.vi_tri) {
            params.push(req.query.vi_tri);
            conditions.push(`bv.vi_tri = $${params.length}`);
}

        const whereSQL = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const countResult = await pool.query(
            `SELECT COUNT(*) AS total
             FROM bai_viet bv
             ${whereSQL}`,
            params
        );

        const totalItems = parseInt(countResult.rows[0].total);

        const queryParams = [...params, limit, offset];

        const result = await pool.query(
            `SELECT
                bv.ma_bai_viet,
                bv.tieu_de,
                bv.slug,
                bv.tom_tat,
                bv.anh_dai_dien,
                cm.ten_chuyen_muc,
                tk.ho_ten AS nguoi_tao,
                bv.trang_thai,
                bv.ngay_tao,
                bv.ngay_dang

             FROM bai_viet bv

             JOIN chuyen_muc cm
                ON bv.ma_chuyen_muc = cm.ma_chuyen_muc

             JOIN tai_khoan tk
                ON bv.ma_nguoi_tao = tk.ma_tai_khoan

             ${whereSQL}

             ORDER BY bv.ngay_tao DESC

             LIMIT $${params.length + 1}
             OFFSET $${params.length + 2}`,
            queryParams
        );
    

        const totalPages = Math.ceil(totalItems / limit);

        res.json({
    ok: true,

    pagination: {
        currentPage: page,
        pageSize: limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
    },

    data: result.rows
});

    } catch (error) {
        console.error("Lỗi lấy bài viết:", error);

        res.status(500).json({
            ok: false,
            message: "Không thể lấy danh sách bài viết"
        });
    }
});


app.post("/api/bai-viet", async (req, res) => {
    try {
        const {
                tieu_de,
                tom_tat,
                noi_dung,
                anh_dai_dien,
                ma_chuyen_muc,
                ma_nguoi_tao,
                trang_thai,
                ngay_dang,
                vi_tri,
                thu_tu
            } = req.body;

        if (
            typeof tieu_de !== "string" ||
            !tieu_de.trim() ||
            typeof noi_dung !== "string" ||
            !noi_dung.trim()
        ) {
            return res.status(400).json({
                ok: false,
                message: "Tiêu đề và nội dung không được để trống"
            });
        }

        const tenTieuDe = tieu_de.trim();
        const slug = taoSlug(tenTieuDe);

        if (!slug) {
            return res.status(400).json({
                ok: false,
                message: "Không thể tạo slug từ tiêu đề"
            });
        }

        const slugCheck = await pool.query(
            `SELECT ma_bai_viet
            FROM bai_viet
            WHERE slug = $1`,
            [slug]
        );

        if (slugCheck.rows.length > 0) {
            return res.status(409).json({
                ok: false,
                message: "Slug bài viết đã tồn tại"
            });
        }

        const categoryId = Number(ma_chuyen_muc);
        const authorId = Number(ma_nguoi_tao);

        if (
            !Number.isSafeInteger(categoryId) ||
            categoryId <= 0 ||
            !Number.isSafeInteger(authorId) ||
            authorId <= 0
        ) {
            return res.status(400).json({
                ok: false,
                message: "Mã chuyên mục hoặc mã người tạo không hợp lệ"
            });
        }

        const categoryResult = await pool.query(
            `SELECT ma_chuyen_muc
             FROM chuyen_muc
             WHERE ma_chuyen_muc = $1`,
            [categoryId]
        );

        if (categoryResult.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Chuyên mục không tồn tại"
            });
        }

        const authorResult = await pool.query(
            `SELECT ma_tai_khoan
             FROM tai_khoan
             WHERE ma_tai_khoan = $1`,
            [authorId]
        );

        if (authorResult.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Tài khoản người tạo không tồn tại"
            });
        }

        const trangThaiBaiViet = trang_thai || "ban_nhap";

        const cacTrangThaiHopLe = [
            "ban_nhap",
            "da_dang",
            "da_go"
        ];

        if (!cacTrangThaiHopLe.includes(trangThaiBaiViet)) {
            return res.status(400).json({
                ok: false,
                message: "Trạng thái bài viết không hợp lệ"
            });
        }

        let ngayDang = null;

        if (ngay_dang) {
            const ngayHopLe = new Date(ngay_dang);

            if (Number.isNaN(ngayHopLe.getTime())) {
                return res.status(400).json({
                    ok: false,
                    message: "Ngày đăng không hợp lệ"
                });
            }

            ngayDang = ngayHopLe;
        }

        if (
            trangThaiBaiViet === "da_dang" &&
            !ngayDang
        ) {
            return res.status(400).json({
                ok: false,
                message: "Bài viết đã đăng phải có ngày đăng"
            });
        }

        const tomTat = typeof tom_tat === "string"
            ? tom_tat.trim() || null
            : null;

        const anhDaiDien = typeof anh_dai_dien === "string"
            ? anh_dai_dien.trim() || null
            : null;

        let viTri = null;
        let thuTu = null;

        if (vi_tri) {

            // Kiểm tra vị trí có tồn tại không
            if (!Object.hasOwn(soLuongViTri, vi_tri)) {
                return res.status(400).json({
                    ok: false,
                    message: "Vị trí hiển thị không hợp lệ"
                });
            }

            viTri = vi_tri;
            thuTu = Number(thu_tu);

            if (
                !Number.isInteger(thuTu) ||
                thuTu < 1 ||
                thuTu > soLuongViTri[viTri]
            ) {
                return res.status(400).json({
                    ok: false,
                    message: "Thứ tự hiển thị không hợp lệ"
                });
            }
        }

        const result = await pool.query(
            `INSERT INTO bai_viet (
                tieu_de,
                slug,
                tom_tat,
                noi_dung,
                anh_dai_dien,
                ma_chuyen_muc,
                ma_nguoi_tao,
                trang_thai,
                ngay_dang,
                vi_tri,
                thu_tu
            )
            VALUES (
                $1, $2, $3, $4, $5,
                $6, $7, $8, $9, $10, $11
            )
            RETURNING *`,
            [
                tenTieuDe,        
                slug,             
                tomTat,           
                noi_dung.trim(),  
                anhDaiDien,       
                categoryId,       
                authorId,         
                trangThaiBaiViet, 
                ngayDang,         
                viTri,             
                thuTu              
            ]
        );
        

        return res.status(201).json({
            ok: true,
            message: "Thêm bài viết thành công",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Lỗi thêm bài viết:", error);

        return res.status(500).json({
            ok: false,
            message: "Không thể thêm bài viết"
        });
    }
});


app.get("/api/bai-viet/:id", async (req, res) => {
    try {
        const rawId = req.params.id;

if (!/^[0-9]+$/.test(rawId) || Number(rawId) <= 0) {
    return res.status(400).json({
        ok: false,
        message: "Mã bài viết không hợp lệ"
    });
}

const id = Number(rawId);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                ok: false,
                message: "Mã bài viết không hợp lệ"
            });
        }

        const result = await pool.query(
            `SELECT
                bv.ma_bai_viet,
                bv.tieu_de,
                bv.slug,
                bv.tom_tat,
                bv.noi_dung,
                bv.anh_dai_dien,
                bv.ma_chuyen_muc,
                bv.vi_tri,
                bv.thu_tu,
                cm.ten_chuyen_muc,
                tk.ho_ten AS nguoi_tao,
                bv.trang_thai,
                bv.ngay_tao,
                bv.ngay_dang,
                bv.ngay_cap_nhat
            FROM bai_viet bv
            JOIN chuyen_muc cm
                ON bv.ma_chuyen_muc = cm.ma_chuyen_muc
            JOIN tai_khoan tk
                ON bv.ma_nguoi_tao = tk.ma_tai_khoan
            WHERE bv.ma_bai_viet = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy bài viết"
            });
        }

        res.json({
            ok: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Lỗi xem chi tiết bài viết:", error);

        res.status(500).json({
            ok: false,
            message: "Không thể lấy chi tiết bài viết"
        });
    }
});


app.get("/api/bai-viet/slug/:slug", async (req, res) => {
    try {
        console.log(">>> ĐÃ CHẠY API GET THEO SLUG");
        console.log("SLUG:", req.params.slug);
        const slug = req.params.slug.trim();

        const result = await pool.query(
            `SELECT
                bv.ma_bai_viet,
                bv.tieu_de,
                bv.slug,
                bv.tom_tat,
                bv.noi_dung,
                bv.anh_dai_dien,
                cm.ten_chuyen_muc,
                tk.ho_ten AS nguoi_tao,
                bv.trang_thai,
                bv.ngay_tao,
                bv.ngay_dang,
                bv.ngay_cap_nhat
            FROM bai_viet bv
            JOIN chuyen_muc cm
                ON bv.ma_chuyen_muc = cm.ma_chuyen_muc
            JOIN tai_khoan tk
                ON bv.ma_nguoi_tao = tk.ma_tai_khoan
            WHERE bv.slug = $1`,
            [slug]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy bài viết"
            });
        }

        res.json({
    ok: true,
    message: "GET THEO SLUG ĐÃ CHẠY THÀNH CÔNG",
    data: result.rows[0]
});

    } catch (error) {
        console.error("Lỗi lấy bài viết theo slug:", error);

        res.status(500).json({
            ok: false,
            message: "Không thể lấy bài viết"
        });
    }
});


app.put("/api/bai-viet/:id", async (req, res) => {
    try {
        console.log("ĐÃ CHẠY API PUT");
console.log("ID:", req.params.id);
console.log("BODY:", req.body);
        const id = Number(req.params.id);


        // Kiểm tra ID
        const current = await pool.query(
            "SELECT * FROM bai_viet WHERE ma_bai_viet = $1",
            [id]
        );

        if (current.rows.length === 0) {
            return res.status(404).json({ ok: false, message: "Không tìm thấy bài viết" });
        }

        const body = { ...current.rows[0], ...req.body };

                const {
            tieu_de,
            tom_tat,
            noi_dung,
            anh_dai_dien,
            ma_chuyen_muc,
            trang_thai,
            vi_tri,
            thu_tu
        } = body;


        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                ok: false,
                message: "Mã bài viết không hợp lệ"
            });
        }

        // Kiểm tra dữ liệu bắt buộc
        if (!tieu_de || !noi_dung || !ma_chuyen_muc) {
            return res.status(400).json({
                ok: false,
                message: "Vui lòng nhập đầy đủ dữ liệu bắt buộc"
            });
        }

        const maChuyenMuc = Number(ma_chuyen_muc);

        if (!Number.isInteger(maChuyenMuc) || maChuyenMuc <= 0) {
            return res.status(400).json({
                ok: false,
                message: "Mã chuyên mục không hợp lệ"
            });
        }

        if (!["ban_nhap", "da_dang", "da_go"].includes(trang_thai)) {
            return res.status(400).json({ ok: false, message: "Trạng thái bài viết không hợp lệ" });
        }

        const ngayDang = trang_thai === "da_dang"
            ? body.ngay_dang || new Date()
            : body.ngay_dang;

        const slug = taoSlug(tieu_de);

        let viTri = null;
        let thuTu = null;

        if (vi_tri) {

            if (!Object.hasOwn(soLuongViTri, vi_tri)) {
                return res.status(400).json({
                    ok: false,
                    message: "Vị trí hiển thị không hợp lệ"
                });
            }

            viTri = vi_tri;
            thuTu = Number(thu_tu);

            if (
                !Number.isInteger(thuTu) ||
                thuTu < 1 ||
                thuTu > soLuongViTri[viTri]
            ) {
                return res.status(400).json({
                    ok: false,
                    message: "Thứ tự hiển thị không hợp lệ"
                });
            }
        }

        const result = await pool.query(
            `UPDATE bai_viet
            SET
                tieu_de = $1,
                slug = $2,
                tom_tat = $3,
                noi_dung = $4,
                anh_dai_dien = $5,
                ma_chuyen_muc = $6,
                trang_thai = $7,
                ngay_cap_nhat = NOW(),
                ngay_dang = $8,
                vi_tri = $10,
                thu_tu = $11
            WHERE ma_bai_viet = $9
            RETURNING *`,
            [
                tieu_de.trim(),           // $1
                slug,                     // $2
                tom_tat || null,          // $3
                noi_dung,                 // $4
                anh_dai_dien || null,     // $5
                maChuyenMuc,              // $6
                trang_thai || "ban_nhap", // $7
                ngayDang,                 // $8
                id,                       // $9
                viTri,                    // $10
                thuTu                     // $11
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy bài viết"
            });
        }

            console.log("PUT RESPONSE:", result.rows[0]);

        res.json({
            ok: true,
            message: "Cập nhật bài viết thành công",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Lỗi cập nhật bài viết:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                ok: false,
                message: "Slug bài viết đã tồn tại"
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                ok: false,
                message: "Chuyên mục không tồn tại"
            });
        }

        res.status(500).json({
            ok: false,
            message: "Không thể cập nhật bài viết"
        });
    }
});


// Xóa bài viết
app.delete("/api/bai-viet/:id", async (req, res) => {
    let client;

    try {
        const id = Number(req.params.id);

        // Kiểm tra ID
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                ok: false,
                message: "Mã bài viết không hợp lệ"
            });
        }

        client = await pool.connect();

        await client.query("BEGIN");

        // Xóa dữ liệu liên kết tác giả của bài viết
        await client.query(
            `DELETE FROM bai_viet_tac_gia
             WHERE ma_bai_viet = $1`,
            [id]
        );

        // Xóa bài viết
        const result = await client.query(
            `DELETE FROM bai_viet
             WHERE ma_bai_viet = $1
             RETURNING *`,
            [id]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                ok: false,
                message: "Không tìm thấy bài viết"
            });
        }

        await client.query("COMMIT");

        res.json({
            ok: true,
            message: "Xóa bài viết thành công",
            data: result.rows[0]
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK");
        }

        console.error("Lỗi xóa bài viết:", error);

        res.status(500).json({
            ok: false,
            message: "Không thể xóa bài viết"
        });

    } finally {
        if (client) {
            client.release();
        }
    }
});


app.listen(3000, ()=>{
    console.log("Server chạy ở localhost:3000");
});
