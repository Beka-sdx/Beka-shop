# BEKA SHOP · เก็บซอร์สโค้ดไว้ใน GitHub

สำเนาเว็บไซต์เวอร์ชัน 4 จาก commit `bb604798954f2759b8972b5074c175ba6dc8682b` พร้อมตัวกลาง PHP สำหรับ wePAY แยกใน `wepay-relay/`
ไฟล์นี้ไม่มีประวัติ Git, ข้อมูลลูกค้า, ออเดอร์จริง, ค่าในฐานข้อมูล, รหัสบัญชี หรือกุญแจส่วนตัว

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
- `drizzle/` มี SQL สำหรับสร้างตาราง D1 บนฐานข้อมูลใหม่ เรียงจาก 0000 ถึง 0002
- `tests/wepay.cjs` ทดสอบกับบัญชีและคำตอบ API จำลอง
- `wepay-relay/` ติดตั้งแยกบนเซิร์ฟเวอร์ PHP ที่ใช้ IP ขาออกที่ได้รับอนุมัติ อ่าน README-TH.txt ในโฟลเดอร์ก่อนใช้งาน

## ตรวจโปรเจกต์

ใช้ Node.js 24 และ npm ในโฟลเดอร์ที่มี package.json

```sh
npm ci
node tests/wepay.cjs
npm run build
```

หากจะลองเปิดหน้าร้านบนเครื่อง ให้รันคำสั่งนี้กับฐานข้อมูลท้องถิ่นใหม่หลัง build สำเร็จ ใช้แต่ละ migration ครั้งเดียวตามลำดับ

```sh
for file in drizzle/*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$file" || break
done
npm run dev
```

## ข้อควรทราบก่อนย้ายโฮสต์

- การเก็บโค้ดใน GitHub ไม่ได้ย้ายเว็บหรือเปิดรับรายการใหม่ GitHub Pages อย่างเดียวรัน API ของโปรเจกต์นี้ไม่ได้
- โปรเจกต์ใช้ Vinext, Cloudflare Worker, ฐานข้อมูล D1 ชื่อ binding DB และระบบเข้าใช้งานของ ChatGPT Sites
- การเข้าใช้งานจริงอาศัยข้อมูลยืนยันตัวตนจากโฮสต์เดิม หากย้ายโฮสต์ต้องจัดระบบยืนยันตัวตนฝั่งเซิร์ฟเวอร์ก่อนเปิดใช้ ห้ามเชื่อถือ header ระบุตัวตนจากผู้เข้าชมโดยตรง
- โฮสต์เดิมเก็บ SHOP_OWNER และ BEKA_RELAY_SIGNING_KEY แยกจากโค้ด ตัวกลาง PHP มีเฉพาะกุญแจสาธารณะสำหรับตรวจสอบคำขอ หากย้ายระบบให้ตั้งกุญแจคู่ใหม่และเปลี่ยนกุญแจสาธารณะที่ตัวกลางให้ตรงกัน
- เก็บบัญชี wePAY และค่าแฮชไว้บนเครื่อง PHP เท่านั้น ใช้ไฟล์ config.example.php เป็นต้นแบบ ห้ามนำ config.php ที่กรอกค่าจริงขึ้น Git
- คงการใช้เครดิตจริงไว้ในสถานะปิด ตรวจค่า callback ใน app/api/wepay/provider.ts และ wepay-relay/public_html/beka-wepay.php รวมถึงสิทธิ์เข้าถึงก่อนเปิดใช้งานจริง
- รายละเอียดระบบและข้อควรระวังเรื่องการรับเงินและตรวจผลอยู่ใน README.md
