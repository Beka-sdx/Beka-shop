import "./fonts.css";
import "./globals.css";
import "./accounts.css";
export const metadata = {
 title: "BEKA SHOP | เติมเกมออนไลน์",
 description: "เลือกเกม ดูราคาแพ็กเกจ และตรวจสอบรายการเติมเกมกับ BEKA SHOP",
 icons: {icon:"/pup.webp"}
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="th"><body>{children}</body></html>
}
