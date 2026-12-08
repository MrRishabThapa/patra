import { PATCH_NOTES } from '../data/patchNotes';
import { nep } from '../lib/nepali';
import { Header, Page } from '../ui/bits';

export function PatchNotes() {
  return (
    <>
      <Header title="अद्यावधिक विवरण" back="/settings" />
      <Page className="space-y-4">
        {PATCH_NOTES.map((note) => (
          <section key={note.version} className="card">
            <h2 className="text-lg font-bold">
              v{nep(note.version)}: {note.title}
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {note.items.map((item) => (
                <li key={item.key}>
                  <strong>{item.key}</strong> — {item.text}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Page>
    </>
  );
}
