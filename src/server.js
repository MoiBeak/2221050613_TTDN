const e = require("express");
const pool = require("./config/db");
const express = require("express");

const app = express();

const PORT = 3000;

app.use(express.json());

// them san pham API 1
app.post("/api/products", async (req, res) => {
  try {
    const { product_name, category_id, unit, description } = req.body;
    //kiem tra du lieu dau vao
    if (!product_name || !category_id) {
      return res.status(400).json({
        success: false,
        message: "ten san pham va danh muc la bat buoc",
      });
    }
    const sql = `
        insert into products
        (product_name,category_id,unit, description)
        value(?, ?, ?, ?)`;
    const [result] = await pool.query(sql, [
      product_name,
      category_id,
      unit || null,
      description || null,
    ]);
    //tra ket qua
    return res.status(201).json({
      success: true,
      message: "them san pham thanh cong",
      data: {
        product_id: result.insertId,
        product_name,
        category_id,
        unit,
        description,
      },
    });
  } catch (error) {
    console.log("loi them san pham:", error);
    return res.status(500).json({
      success: false,
      message: "khong the them san pham",
    });
  }
});

//Get danh sach san pham APi so 2
app.get("/api/products", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * from products");
    return res.status(200).json({
      success: true,
      message: "lay du lieu thanh cong",
      data: rows,
    });
  } catch (error) {
    console.log("loi k tim thay danh sach", error);
    return res.status(500).json({
      success: false,
      message: "khong tim thay danh sach san pham",
    });
  }
});

//tim kiem san pham theo ten API so 4
app.get("/api/products/search", async (req, res) => {
  try {
    const keyword = `%${req.query.name}%`;
    const [rows] = await pool.query(
      "SELECT * from products where product_name like ?",
      [keyword],
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "khong tim thay san pham",
      });
    }
    res.status(200).json({
      success: true,
      message: "danh sach san pham ",
      data: rows,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "loi sever",
    });
  }
});

//get san pham theo id APi 3
app.get("/api/products/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "du lieu khong hop le",
      });
    }
    const [rows] = await pool.query(
      "SELECT * from products where product_id = ?",
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "khong tim thay san pham",
      });
    }
    res.status(200).json({
      success: true,
      message: "tim thay san pham",
      data: rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "loi sever ",
    });
  }
});

// api so 5 cap nhat thong tin san pham bang put
app.put("/api/products/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { product_name } = req.body;
    //kiem tra id
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID san pham khong hop le",
      });
    }
    // Kiem tra ten san pham
    if (!product_name) {
      return res.status(400).json({
        success: false,
        message: "Vui long nhap ten san pham",
      });
    }
    const [rows] = await pool.query(
      "SELECT * from products where product_id = ?",
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "san pham k ton tai",
      });
    }
    await pool.query(
      "update products set product_name = ? where product_id = ?",
      [product_name, id],
    );

    return res.status(200).json({
      success: true,
      message: "cap nhat thong tin thanh cong",
      data: {
        ...rows[0],
        product_name: product_name,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "loi sever",
    });
  }
});

// API 6 xac nhan phieu nhap
app.put("/api/import-receipts/:id/complete", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      message: "du lieu dau vao (id) khong hop le",
    });
  }
  const connection = await pool.getConnection();
  try {
    //  Bat dau transaction
    await connection.beginTransaction();

    //kiem tra phieu nhap va khoa dong du lieu
    const [receipts] = await connection.query(
      ` Select import_id, status
      from import_receipts
      where import_id = ?
      for update`,
      [id],
    );
    if (receipts.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "phieu nhap khong ton tai",
      });
    }
    // chi cho phep xac nhan phieu draft
    if (receipts[0].status !== "DRAFT") {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "phieu nhap khong o trang thai DRAFT",
      });
    }
    // lay chi tiet phieu nhap
    const [details] = await connection.query(
      ` select product_id, quantity
        from import_details
        where import_id = ?`,
      [id],
    );
    if (details.length === 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "phieu nhap chx co san pham",
      });
    }
    // cong so luong vao kho
    for (const item of details) {
      await connection.query(
        `insert into inventories (product_id, quantity)
          value (?, ?)
          on duplicate key update
          quantity = quantity + values(quantity)`,
        [item.product_id, item.quantity],
      );
    }
    // cap nhat trang thai phieu nhap
    await connection.query(
      `update import_receipts
      set status = "COMPLETED"
      where import_id = ?`,
      [id],
    );
    // xac nhan transaction
    await connection.commit();
    return res.status(200).json({
      success: true,
      message: "xac nhan phieu nhap thanh cong",
      data: {
        import_id: id,
        status: "COMPLETED",
      },
    });
  } catch (error) {
    await connection.rollback();
    console.error("loi xac nhan phieu nhap", error);
    return res.status(500).json({
      success: false,
      message: "loi sever khi xac nhan phieu nhap",
    });
  } finally {
    connection.release();
  }
});
//Them danh muc san pham (api 7)
app.post("/api/categories", async (req, res) => {
  try {
    const { category_name, description } = req.body;
    if (typeof category_name !== "string" || category_name.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "ten k duoc de trong hoac chi co dau cach",
      });
    }
    const categoriesName = category_name.trim();
    const sql = `
            insert into categories(category_name, description)
            values(?, ?)
              `;

    const [result] = await pool.query(sql, [
      categoriesName,
      description || null,
    ]);

    return res.status(201).json({
      success: true,
      message: "them danh muc san pham thanh cong",
      data: {
        category_id: result.insertId,
        category_name: categoriesName,
        description,
      },
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ success: false, message: "danh muc san pham da ton tai" });
    }
    console.error(error);
    return res.status(500).json({
      success: false,
      message: " loi Server",
    });
  }
});
// lay danh sach danh muc( api 8)
app.get("/api/categories", async (req, res) => {
  try {
    const [rows] = await pool.query(`select * from categories`);
    return res.status(200).json({
      success: true,
      message: "lay danh sach danh muc thanh cong",
      data: rows,
    });
  } catch (error) {
    console.log("loi lay danh sach danh muc", error);
    return res.status(500).json({
      success: false,
      message: " loi sever",
    });
  }
});
// them nha cung cap (api 9)
app.post("/api/suppliers", async (req, res) => {
  try {
    const { supplier_name, phone, address, email } = req.body;
    if (typeof supplier_name !== "string" || supplier_name.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "du lieu ten nha cung cap k hop le",
      });
    }
    const supplierName = supplier_name.trim();
    const sql = `insert into suppliers(supplier_name, phone, address, email)
                  value(?, ?, ?, ?)`;
    const [result] = await pool.query(sql, [
      supplierName,
      phone || null,
      address || null,
      email || null,
    ]);
    return res.status(201).json({
      success: true,
      message: "them nha cung cap thanh cong",
      data: { supplier_id: result.insertId, supplier_name: supplierName },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "loi sever",
    });
  }
});
// lay danh sach nha cung cap(api 10)
app.get("/api/suppliers", async (req, res) => {
  try {
    const [rows] = await pool.query(`select * from suppliers`);
    return res.status(200).json({
      success: true,
      message: "danh sach nha cung cap",
      data: rows,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "loi sever",
    });
  }
});
// cap nhat trang thai nha cung cap (api 11)
app.put("/api/suppliers/:id/status", async (req, res) => {
  try {
    const supplierId = Number(req.params.id);

    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      return res.status(400).json({
        success: false,
        message: "du lieu dau vao khong hop le",
      });
    }

    const { is_active } = req.body;

    if (!Number.isInteger(is_active) || ![0, 1].includes(is_active)) {
      return res.status(400).json({
        success: false,
        message: "du lieu dau vao k hop le",
      });
    }
    const [rows] = await pool.query(
      "select supplier_id from suppliers where supplier_id = ?",
      [supplierId],
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "k tim thay nha cung cap ",
      });
    }
    await pool.query(
      "update suppliers set is_active = ? WHERE supplier_id = ?",
      [is_active, supplierId],
    );
    return res.status(200).json({
      success: true,
      message: "thay doi trang thai thanh cong",
      data: { supplier_id: supplierId, is_active: is_active },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "loi sever",
    });
  }
});
//tao phieu nhap kho moi (api 12)
app.post("/api/import-receipts", async (req, res) => {
  try {
    const { supplier_id, note } = req.body;
    if (!Number.isInteger(supplier_id) || supplier_id <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "du lieu dau vao khonh hop le" });
    }
    if (note !== undefined && note !== null && typeof note !== "string") {
      return res.status(400).json({
        success: false,
        message: "note khong hop le",
      });
    }
    if (typeof note == "string" && note.length > 255) {
      return res
        .status(400)
        .json({ success: false, message: "note co do dai duoi 255 ki tu" });
    }
    const [rows] = await pool.query(
      "select supplier_id, is_active from suppliers where supplier_id = ?",
      [supplier_id],
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "nha cung cap k ton tai",
      });
    }
    if (rows[0].is_active === 0) {
      return res.status(400).json({
        success: false,
        message: "nha cung cap da ngung hop tac",
      });
    }
    const [result] = await pool.query(
      `INSERT INTO import_receipts
      (supplier_id, created_by, note, status)
      VALUES (?, ?, ?, 'DRAFT')`,
      [supplier_id, 1, note || null],
    );
    res.status(201).json({
      success: true,
      message: "tao phieu nhap kho thanh cong",
      data: {
        import_id: result.insertId,
        supplier_id: supplier_id,
        created_by: 1,
        status: "DRAFT",
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "loi sever",
    });
  }
});
//them san pham vao chi tiet phieu nhap kho(api 13)
app.post("/api/import-receipts/:id/details", async (req, res) => {
  let connection;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      await connection.rollback();
      transactionStarted = true;
      return res.status(400).json({
        success: false,
        message: "du lieu dau vao k hop le",
      });
    }
    const [rows] = await connection.query(
      "select import_id, status from import_receipts where import_id = ? for update",
      [id],
    );
    if (rows.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({
        success: false,
        message: " phieu nhap khong ton tai",
      });
    }
    if (rows[0].status !== "DRAFT") {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "phieu nhap phai o trang thai draft",
      });
    }
    const { product_id, quantity, unit_price } = req.body;
    if (!Number.isInteger(product_id) || product_id <= 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "product_id khong hop le",
      });
    }
    const [result] = await connection.query(
      "select product_id, is_active from products where product_id = ? for update",
      [product_id],
    );
    if (result.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({
        success: false,
        message: "san pham k ton tai",
      });
    }
    if (result[0].is_active !== 1) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "san pham nay da ngung hoat dong",
      });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "so luong nhap vao phai la so nguyen duong",
      });
    }
    if (
      typeof unit_price !== "number" ||
      !Number.isFinite(unit_price) ||
      unit_price < 0
    ) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "don gia k hop le",
      });
    }
    const [details] = await connection.query(
      "select import_detail_id,quantity,unit_price from import_details where import_id = ? and product_id = ? for update",
      [id, product_id],
    );
    if (details.length === 0) {
      await connection.query(
        "insert into import_details (import_id,product_id,quantity,unit_price) value(?, ?, ?, ?) ",
        [id, product_id, quantity, unit_price],
      );
      await connection.commit();
      transactionStarted = false;
      return res
        .status(201)
        .json({ success: true, message: "them san pham thanh cong" });
    } else {
      if (Number(details[0].unit_price) !== unit_price) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(400).json({
          success: false,
          message: "loi don gia",
        });
      } else {
        const newQuantity = Number(details[0].quantity) + quantity;
        await connection.query(
          "update import_details set quantity = ? where import_detail_id = ? ",
          [newQuantity, details[0].import_detail_id],
        );
        await connection.commit();
        transactionStarted = false;
        return res
          .status(200)
          .json({ success: true, message: "them so luong thanh cong" });
      }
    }
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
      }
    }
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "loi server",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});
// lay danh sach phieu nhap kho (api 14)
app.get("/api/import-receipts", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        ir.import_id,
        s.supplier_name,
        u.user_id,
        u.full_name,
        ir.import_date,
        ir.note,
        ir.status,
        ir.created_at
      FROM import_receipts ir
      JOIN suppliers s
        ON ir.supplier_id = s.supplier_id
      JOIN users u
        ON ir.created_by = u.user_id
      ORDER BY ir.import_id DESC
    `);

    return res.status(200).json({
      success: true,
      message: "Lay danh sach phieu nhap thanh cong",
      data: rows,
    });
  } catch (error) {
    console.error("Loi lay danh sach phieu nhap:", error);

    return res.status(500).json({
      success: false,
      message: "Loi server",
    });
  }
});
// lay thong tin chi tiet mot phieu nhap (api 15)

app.get("/api/import-receipts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "id khong hop le",
      });
    }
    const [rows] = await pool.query(
      `select 
                                      ir.import_id,
                                      s.supplier_name,
                                      u.full_name,
                                      ir.import_date,
                                      ir.status,
                                      p.product_name,
                                      id.unit_price,
                                      id.quantity,
                                      ir.note,
                                      p.unit
                                    from import_receipts ir 
                                    join suppliers s 
                                      on ir.supplier_id = s.supplier_id 
                                    join  users u 
                                      on ir.created_by = u.user_id 
                                    left join import_details id 
                                      on id.import_id =ir.import_id 
                                    left join products p 
                                      on id.product_id = p.product_id 
                                    where ir.import_id = ? `,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "id phieu nhap k ton tai",
      });
    }
    return res.status(200).json({
      success: true,
      message: "truy xuat du lieu thanh cong",
      data: rows,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "loi sever",
    });
  }
});
//tao phieu xuat kho (api 17)
app.post("/api/export-receipts", async (req, res) => {
  try {
    const { receiver_name, receiver_phone, note } = req.body;

    if (
      typeof receiver_name !== "string" ||
      receiver_name.length > 100 ||
      receiver_name.trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "ten nguoi nhan k hop le",
      });
    }
    if (
      receiver_phone !== undefined &&
      (typeof receiver_phone !== "string" ||
        receiver_phone.length > 20 ||
        receiver_phone.trim() === "")
    ) {
      return res.status(400).json({
        success: false,
        message: "so dien thoai k hop le",
      });
    }
    if (
      note !== undefined &&
      (typeof note !== "string" || note.length > 255 || note.trim() === "")
    ) {
      return res.status(400).json({
        success: false,
        message: "note k hop le",
      });
    }

    const [result] = await pool.query(
      "insert into export_receipts (created_by, receiver_name, receiver_phone, note, status) values(?, ?, ?, ?, ?) ",
      [1, receiver_name, receiver_phone || null, note || null, "DRAFT"],
    );
    return res.status(201).json({
      success: true,
      message: "Tao phieu xuat thanh cong",
      data: {
        export_id: result.insertId,
        created_by: 1,
        receiver_name,
        receiver_phone: receiver_phone || null,
        note: note || null,
        status: "DRAFT",
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Loi server",
    });
  }
});
//them san pham vao phieu xuat(api 18)
app.post("/api/export-receipts/:id/details", async (req, res) => {
  let connection;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "du lieu dau vao k hop le",
      });
    }
    const [rows] = await connection.query(
      "select export_id, status from export_receipts where export_id = ?  for update;",
      [id],
    );
    if (rows.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({
        success: false,
        message: "k tim thay phieu xuat",
      });
    }
    if (rows[0].status !== "DRAFT") {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "trang thai cua phieu k hop le",
      });
    }
    const { product_id, quantity } = req.body;
    if (!Number.isInteger(product_id) || product_id <= 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "du lieu dau vao k hop le",
      });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "du lieu dau vao k hop le",
      });
    }
    const [newRows] = await connection.query(
      "select product_id, is_active from products where product_id = ? for update",
      [product_id],
    );
    if (newRows.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({
        success: false,
        message: "san pham k ton tai",
      });
    }
    if (newRows[0].is_active === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: "san pham da ngung hoat dong",
      });
    }
    const [result] = await connection.query(
      "select export_detail_id, quantity from export_details where export_id = ? and product_id = ? for update",
      [id, product_id],
    );
    if (result.length === 0) {
      await connection.query(
        "insert into export_details (export_id, product_id, quantity) values (?, ?, ?);",
        [id, product_id, quantity],
      );
      await connection.commit();
      transactionStarted = false;
      return res.status(201).json({
        success: true,
        message: "them san pham vao phieu xuat thanh cong",
      });
    } else {
      const newQuantity = Number(result[0].quantity) + quantity;
      await connection.query(
        "update export_details set quantity = ? where export_detail_id = ?  ",
        [newQuantity, result[0].export_detail_id],
      );
      await connection.commit();
      transactionStarted = false;
      return res.status(200).json({
        success: true,
        message: "cap nhat so luong san pham thanh cong",
      });
    }
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
      }
    }
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "loi server",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});
//get ra danh sach phieu xuat (api 19)
app.get("/api/export-receipts", async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT
                                        er.export_id,
                                        u.user_id,
                                        u.full_name,
                                        er.receiver_name,
                                        er.receiver_phone,
                                        er.export_date,
                                        er.note,
                                        er.status,
                                        er.created_at
                                    FROM export_receipts er
                                    JOIN users u ON er.created_by = u.user_id
                                    ORDER BY er.export_id DESC;`);
    return res.status(200).json({
      success: true,
      message: "danh sach phieu xuat",
      data: rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "loi server",
    });
  }
});
//Lay chi tiet mot phieu xuat (api 20)
app.get("/api/export-receipts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "du lieu dau vao k hop le",
      });
    }
    const [rows] = await pool.query(
      `SELECT
                                        er.export_id,
                                        u.user_id,
                                        u.full_name,
                                        er.receiver_name,
                                        er.receiver_phone,
                                        er.export_date,
                                        er.note,
                                        er.status,
                                        er.created_at,
                                        ed.export_detail_id,
                                        p.product_id,
                                        p.product_name,
                                        p.unit,
                                        ed.quantity
                                    FROM export_receipts er
                                    JOIN users u
                                        ON er.created_by = u.user_id
                                    LEFT JOIN export_details ed
                                        ON er.export_id = ed.export_id
                                    LEFT JOIN products p
                                        ON ed.product_id = p.product_id
                                    WHERE er.export_id = ?;`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "phieu xuat k ton tai",
      });
    }
    return res.status(200).json({
      success: true,
      message: "lay ra du lieu phieu xuat thanh cong",
      data: rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "loi server",
    });
  }
});
// khoi dong lai Server
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
