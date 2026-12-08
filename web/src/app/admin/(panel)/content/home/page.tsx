import { requireAdmin } from "@/lib/admin";
import { getMediaMap, imageUrl, mediaUrl } from "@/lib/media";
import { getSetting } from "@/lib/settings";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { ANNOUNCEMENT_FIELDS, HOME_FIELDS } from "../../settings/fields";
import { saveSettings } from "../../settings/actions";

export const metadata = { title: "صفحهٔ اول" };

export default async function HomeContent() {
  await requireAdmin("content");
  const [home, ann] = await Promise.all([getSetting("home"), getSetting("announcement")]);
  const m = await getMediaMap([home.heroImageId, home.heroVideoId, home.giftImageId, home.storyImageId, ...home.instagramImages]);
  const item = (id: number | null) => {
    const r = id ? m.get(id) : undefined;
    return r ? { id: r.id, kind: r.kind, name: r.originalName, url: r.kind === "image" ? imageUrl(r, 400) : mediaUrl(r.path) } : null;
  };
  return (
    <>
      <div className="ad-top"><h1>صفحهٔ اول</h1><a className="btn lt" href="/" target="_blank" rel="noopener">دیدن صفحهٔ اول ↗</a></div>
      <h2 style={{ fontSize: 17 }}>نوار اعلان</h2>
      <SettingsForm fields={ANNOUNCEMENT_FIELDS} value={ann as never} media={{}} save={saveSettings.bind(null, "announcement")} />
      <h2 style={{ fontSize: 17, marginTop: 24 }}>محتوای صفحهٔ اول</h2>
      <SettingsForm
        fields={HOME_FIELDS}
        value={home as never}
        media={{ heroImageId: item(home.heroImageId), heroVideoId: item(home.heroVideoId), giftImageId: item(home.giftImageId), storyImageId: item(home.storyImageId) }}
        galleries={{ instagramImages: home.instagramImages.map((id) => item(id)).filter((x): x is NonNullable<typeof x> => !!x) }}
        save={saveSettings.bind(null, "home")}
      />
    </>
  );
}
