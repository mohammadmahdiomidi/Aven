import { requireAdmin } from "@/lib/admin";
import { getSetting } from "@/lib/settings";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { MENU_FIELDS } from "../../settings/fields";
import { saveSettings } from "../../settings/actions";

export const metadata = { title: "منوها" };

export default async function Menus() {
  await requireAdmin("content");
  return (
    <>
      <div className="ad-top"><h1>منوها</h1></div>
      <SettingsForm fields={MENU_FIELDS} value={(await getSetting("menu")) as never} media={{}} save={saveSettings.bind(null, "menu")} />
    </>
  );
}
