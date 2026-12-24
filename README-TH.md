# BEKA SHOP · Supabase และ Cloudflare

ดู [คู่มือการติดตั้ง ย้ายข้อมูล และทดสอบ](supabase/README-TH.md) ก่อน Deploy

## เก็บไว้ก่อน

ถ้าต้องการแค่สำรองจากมือถือ อัปโหลด ZIP ทั้งไฟล์ไปยัง repository ส่วนตัวได้เลย
ถ้าต้องการดูโค้ดและติดตามการแก้ไข ให้แตก ZIP แล้วใช้โฟลเดอร์ BEKA-SHOP เป็นรากของ repository โดยให้เห็น package.json และ .gitignore ที่ระดับบนสุด
อย่าลืมไฟล์ที่ขึ้นต้นด้วยจุด รวมถึง .openai/hosting.json ที่สคริปต์ build ต้องใช้

วิธีใช้ Git เมื่อสร้าง repository แบบ Private ที่ว่างเปล่าแล้ว ให้เปิดเทอร์มินัลในโฟลเดอร์ BEKA-SHOP
และแทน YOUR_USERNAME กับชื่อ repository ในคำสั่งด้วยค่าจริง ตรวจไฟล์ใน git status ก่อน commit

```sh
git init -b main
git add .
git status --short
git commit -m "Import BEKA SHOP v4"
git remote add origin https://github.com/YOUR_USERNAME/beka-shop.git
git push -u origin main
```

## โครงสร้าง

- `app/` รวมหน้าร้าน บัญชีสมาชิกที่ /account และหลังบ้านที่ /admin
- `app/api/` จัดการออเดอร์ สมาชิก และการเชื่อมต่อ wePAY
- `public/` รวมรูปเกม มาสคอต ฟอนต์ และใบอนุญาตฟอนต์
- `supabase/` มี schema PostgreSQL และคู่มือย้ายข้อมูล ส่วน drizzle เก็บประวัติ D1 เดิม
- `tests/wepay.cjs` ทดสอบกับบัญชีและคำตอบ API จำลอง
- `wepay-relay/` ติดตั้งแยกบนเซิร์ฟเวอร์ PHP ที่ใช้ IP ขาออกที่ได้รับอนุมัติ อ่าน README-TH.txt ในโฟลเดอร์ก่อนใช้งาน

## ตรวจโปรเจกต์

ใช้ Node.js 24 และ npm ในโฟลเดอร์ที่มี package.json

```sh
npm ci
node tests/auth.cjs
npm run build
```

## ข้อควรทราบ

- โฮสต์เดิมเก็บ SHOP_OWNER และ BEKA_RELAY_SIGNING_KEY แยกจากโค้ด ตัวกลาง PHP มีเฉพาะกุญแจสาธารณะสำหรับตรวจสอบคำขอ หากย้ายระบบให้ตั้งกุญแจคู่ใหม่และเปลี่ยนกุญแจสาธารณะที่ตัวกลางให้ตรงกัน
- เก็บบัญชี wePAY และค่าแฮชไว้บนเครื่อง PHP เท่านั้น ใช้ไฟล์ config.example.php เป็นต้นแบบ ห้ามนำ config.php ที่กรอกค่าจริงขึ้น Git
- คงการใช้เครดิตจริงไว้ในสถานะปิด ตรวจค่า callback ใน app/api/wepay/provider.ts และ wepay-relay/public_html/beka-wepay.php รวมถึงสิทธิ์เข้าถึงก่อนเปิดใช้งานจริง
- รายละเอียดระบบและข้อควรระวังเรื่องการรับเงินและตรวจผลอยู่ใน README.md
