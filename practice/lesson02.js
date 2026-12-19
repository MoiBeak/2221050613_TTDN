// const products = [
//   {
//     id: 1,
//     name: "Thước kẻ",
//     price: 8000,
//     quantity: 30,
//     category: "Văn phòng phẩm",
//   },
//   {
//     id: 2,
//     name: "Bút bi",
//     price: 5000,
//     quantity: 50,
//     category: "Văn phòng phẩm",
//   },
//   { id: 3, name: "Vở", price: 12000, quantity: 20, category: "Văn phòng phẩm" },
//   {
//     id: 4,
//     name: "Balo",
//     price: 150000,
//     quantity: 5,
//     category: "Văn phòng phẩm",
//   },
//   {
//     id: 5,
//     name: "Máy tính",
//     price: 250000,
//     quantity: 10,
//     category: "Văn phòng phẩm",
//   },
// ];
// function getProductNames(products) {
//   let kq = products.map((p) => p.name);
//   return kq;
// }
// function getLowStockProducts(products) {
//   let kq = products.filter((p) => p.quantity < 20);
//   return kq;
// }
// function getTotalQuantity(products) {
//   let result = products.reduce((acc, cur) => {
//     return (acc = +cur.quantity);
//   }, 0);
//   return result;
// }
// function getTotalInventoryValue(products) {
//   let result = products.reduce((acc, cur) => {
//     return (acc = +cur.price * cur.quantity);
//   }, 0);
//   return result;
// }
// function getTotalStockByCategory(products) {
//   let mang = products.filter(
//     (p) => p.category.toLowerCase() === "văn phòng phẩm",
//   );
//   let result = mang.reduce((acc, cur) => {
//     return acc + cur.quantity;
//   }, 0);
//   return result;
// }
// const product1 = [
//   { id: 1, name: "Bút", quantity: 20 },
//   { id: 2, name: "Vở", quantity: 0 },
//   { id: 3, name: "Balo", quantity: 10 },
// ];
// function getProductById(product1, id) {
//   return product1.find((p) => p.id === id);
// }
// function hasOutOfStockProduct(product1) {
//   return product1.some((p) => p.quantity === 0);
// }
// function areAllProductsAvailable(product1) {
//   return product1.every((p) => p.quantity > 0);
// }
// const myPromise = new Promise((resolve, reject) => {
//   const success = true;
//   if (success) {
//     resolve("lay du lieu thanh cong");
//   } else {
//     reject("lay du lieu that bai");
//   }
// });
// const product1 = [
//   { id: 1, name: "Bút", quantity: 20 },
//   { id: 2, name: "Vở", quantity: 0 },
//   { id: 3, name: "Balo", quantity: 10 },
// ];
function getProducts(product1) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      resolve(product1);
    }, 2000);
  });
}
getProducts(product1)
  .then((data) => {
    console.log("danh sach san pham");
    console.log(data);
  })
  .catch((error) => {
    console.log("loi");
    console.log(error);
  });
function getProductById(product1, id) {
  return new Promise((resolve, reject) => {
    let result = product1.find((p) => p.id === id);
    if (result) {
      setTimeout(() => {
        resolve(result);
      }, 2000);
    } else {
      setTimeout(() => {
        reject("khong tim thay san pham");
      }, 2000);
    }
  });
}
getProductById(product1, 2)
  .then((data) => {
    console.log("tim thay san pham");
    console.log(data);
  })
  .catch((error) => {
    console.log("k tim thay san pham");
    console.log(error);
  });
function checkStock(product1, id) {
  return new Promise((resolve, reject) => {
    let result = product1.find((p) => p.id === id);
    if (!reject) {
      reject("khong tim thay san pham");
    } else if (result.quantity > 0) {
      resolve("san pham con hang");
    } else if (result.quantity === 0) {
      reject("san pham het hang");
    }
  });
}
checkStock(product1, 1)
  .then((data) => {
    console.log("san pham con hang");
    console.log(data);
  })
  .catch((error) => {
    console.log(error);
  });

async function checkProductStock(id) {
  // Gọi getProductById()
  try {
    const data = await getProductById(product1, id);
    if (data.quantity > 0) {
      console.log("tim thay san pham");
    } else {
      console.log("het hang");
    }
  } catch (error) {
    console.log(error);
  }
  // Nếu quantity > 0: in "Còn hàng"
  // Nếu quantity === 0: in "Hết hàng"
  // Nếu không tìm thấy: bắt lỗi
}
async function importStock(id, amount) {
  // 1. Kiểm tra amount > 0
  // 2. Tìm sản phẩm bằng getProductById()
  // 3. Cộng amount vào quantity
  // 4. In số lượng mới
  // 5. Bắt lỗi bằng try/catch
  try {
    if (amount <= 0) {
      throw new error("so luong nhap vao phai lon hon 0");
    }
    const data = await getProductById(product1, id);
    data.quantity += amount;
    console.log("nhap kho thanh cong");
    console.log("so luong hang ms la", data.quantity);
  } catch (error) {
    console.log("loi", error.message || error);
  }
}
async function exportStock(id, amount) {
  try {
    if (amount <= 0) {
      throw new error("so luong nhap vao phai lon hon 0");
    }
    const data = await getProductById(product1, id);
    if (data.quantity >= amount) {
      data.quantity -= amount;
      console.log("xuat hang thanh cong");
      console.log("so luong hang con lai la", data.quantity);
    } else {
      console.log("khong du hang de xuat");
    }
  } catch (error) {
    console.log("loi", error.message || error);
  }
}
