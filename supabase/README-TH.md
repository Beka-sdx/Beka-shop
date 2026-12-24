# ตั้งค่า BEKA SHOP บน Supabase

Cloudflare ให้บริการหน้าเว็บและรัน API ฝั่งเซิร์ฟเวอร์ ส่วน Supabase Auth ดูแลบัญชีและ Supabase PostgreSQL เก็บข้อมูลร้านทั้ง 7 ตารางใน schema `beka` ห้ามเปิด schema นี้ผ่าน Data API หรือใส่รหัสฐานข้อมูลในโค้ดหน้าเว็บ

## ก่อนเปลี่ยน Production

1. ทดสอบกับโปรเจกต์แยกก่อน เปิด Supabase SQL Editor และรัน [schema.sql](schema.sql) ครั้งเดียวบนโปรเจกต์ที่ยังไม่มี schema นี้ สคริปต์สร้างบัญชีฐานข้อมูล `beka_runtime` และแสดงรหัสสุ่มครั้งเดียว เก็บในตัวจัดการรหัสผ่าน ถ้าชื่อ schema หรือ role ซ้ำ ให้ตรวจสอบของเดิมก่อน ห้ามลบเพื่อรันซ้ำ
2. เปิด Connect ใน Supabase เลือก Transaction pooler ใช้ host จากโปรเจกต์นั้นและพอร์ต 6543 เปลี่ยนชื่อผู้ใช้เป็น `beka_runtime.<project-ref>` และใช้รหัสที่ได้ในขั้นแรก รูปแบบคือ `postgresql://beka_runtime.<project-ref>:<password>@<pooler-host>:6543/postgres` ใส่เฉพาะใน Cloudflare **Runtime variables and secrets → Production → Add variable → Secret** ชื่อ `SUPABASE_DB_URL` ห้ามใส่ใน Builds, GitHub หรือแชต
3. ตั้งค่า Runtime ให้ครบทั้ง `SUPABASE_URL` และ `SUPABASE_PUBLISHABLE_KEY` จากโปรเจกต์เดียวกัน เปิด Email และ Allow new users to sign up ใน Auth กำหนด Site URL เป็นโดเมนร้าน และเพิ่ม URL `https://beka-shop.nakamuralove24.workers.dev/account` ใน Redirect URLs ตรวจการส่งอีเมลยืนยันด้วย SMTP ของร้านก่อนเปิดสาธารณะ
4. กำหนด `SHOP_OWNER` เป็นอีเมลที่ยืนยันแล้ว และ `SHOP_OWNER_ID` เป็น UUID จาก Auth → Users ของเจ้าของร้าน เก็บค่าผู้ให้บริการเดิมไว้ ปิด `BEKA_SALES` และ `WEPAY_LIVE` ระหว่างทดสอบ
5. ตรวจคำสั่ง Builds ของ Cloudflare เอาเฉพาะส่วนแก้ชื่อหรือ ID ฐานข้อมูล D1 และคำสั่ง migrate D1 ออก คงขั้นตอน build ของ Vinext และการตั้งค่าอื่นไว้ ตรวจว่า Deploy เก็บตัวแปร Runtime ไว้ เช่นใช้ `--keep-vars` กับ wrangler deploy ตรวจ `nodejs_compat` และอย่าให้ Preview เข้าถึงข้อมูลจริง

## ย้ายข้อมูลเมื่อมีร้านเดิม

สำรอง D1 เก็บไว้ในพื้นที่ส่วนตัวนอก Git หยุดการเขียนข้อมูลและรอให้คำสั่งเติมเงินที่ค้างอยู่สิ้นสุดก่อนเก็บสำเนาสุดท้าย ระหว่างย้ายต้องหยุดอัปเดตจากหน้าร้าน หลังบ้าน และ callback ทั้งหมด ยืนยันชื่อฐานก่อน export ใช้ Node.js 24, npm ci และ SQLite CLI

```sh
npx wrangler d1 export beka-shop --remote --output=../beka-backup.sql
sqlite3 -bail ../beka-snapshot.sqlite < ../beka-backup.sql
node scripts/import-d1.mjs ../beka-snapshot.sqlite
node scripts/import-d1.mjs ../beka-snapshot.sqlite --commit
```

ใช้ไฟล์ SQLite ใหม่เสมอ ตั้ง `MIGRATION_DATABASE_URL` ในเครื่องที่ดูแลการย้ายเท่านั้น โดยใช้บัญชีเจ้าของฐานข้อมูลปลายทางผ่าน session pooler ที่มีสิทธิ์ล็อกตาราง คำสั่งแรกของ Node จะแสดงจำนวนแถวแล้ว rollback ตรวจยอดก่อนใช้ --commit สคริปต์จะหยุดหาก schema ไม่ตรงหรือปลายทางมีข้อมูลแล้ว หากไม่มีข้อมูลเดิมให้ข้ามขั้นนี้

ตรวจจำนวนแถว ยอดขาย สลิป ประวัติและงาน wePAY เทียบต้นทางก่อนเปิดร้านอีกครั้ง สคริปต์รักษา owner เดิมไว้ บัญชีเก่าที่ไม่ได้ใช้ Supabase UUID ต้องตรวจและจับคู่ตัวตนแยกก่อนเปิดใช้งาน ห้ามจับคู่จากชื่อเล่นหรือให้ผู้อื่นเข้าถึงประวัติเดิม สคริปต์ไม่ย้ายรหัสผ่านหรือสร้างผู้ใช้ Auth

## ตรวจหลัง Deploy

- ตรวจว่าฟอร์มสมัครแสดง ยืนยันอีเมล เข้าสู่ระบบ เปิด /account บันทึกไอดีเกมและโหลดซ้ำ ทดสอบบัญชีอื่นแยกจากกันและตรวจ /admin
- หากสมัครไม่ผ่าน ดู Workers Logs ที่ auth.failure หรือ auth.rejected เทียบเวลากับ Supabase Auth Logs หากโหลดข้อมูลร้านไม่ได้ ดู shop.request ตรวจค่าฐานข้อมูลและสิทธิ์ ห้ามแชร์คุกกี้ รหัสผ่าน หรือ URL ที่มีรหัส
- เก็บฐาน D1 และข้อมูลการผูก DB เดิมไว้สำหรับย้อนกลับ หากยังไม่มีรายการใหม่ให้คืน Worker รุ่นเดิมพร้อม binding DB หากมีการเขียนข้อมูลใหม่แล้วให้หยุดระบบและกระทบยอดก่อนย้อนกลับ เพื่อป้องกันข้อมูลหายหรือเติมซ้ำ

## การทดสอบ

รัน `node tests/auth.cjs` สำหรับ Auth จำลอง ส่วน `node tests/import.mjs` และ `node tests/wepay.cjs` ให้กำหนด `TEST_DATABASE_URL` ชี้ไปที่ PostgreSQL บน 127.0.0.1 ใช้คลัสเตอร์ว่างแยกกันต่อชุดทดสอบ เนื่องจากแต่ละชุดสร้าง schema และ role ใหม่ทั้งหมด ชุดทดสอบจำลองผู้ให้บริการ ไม่มีการส่งคำสั่งเติมเงินจริง
