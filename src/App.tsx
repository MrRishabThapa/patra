import { Fragment } from 'react';
import { useLang } from './core/lib/i18n';
import { usePath } from './core/lib/router';
import { BankEditor } from './features/scan/screens/BankEditor';
import { BuildDraft } from './features/scan/screens/BuildDraft';
import { DraftList, NewDraftClass, NewDraftSchool } from './features/scan/screens/DraftList';
import { DraftScreen } from './features/scan/screens/DraftScreen';
import { SetScreen } from './features/scan/screens/SetScreen';
import { Builder } from './features/paper/screens/Builder';
import { Home } from './features/account/screens/Home';
import { Login } from './features/account/screens/Login';
import { NewDetails, PickClass, PickSchool } from './features/paper/screens/NewPaper';
import { PaperDetails } from './features/paper/screens/PaperDetails';
import { Papers } from './features/paper/screens/Papers';
import { PatchNotes } from './features/account/screens/PatchNotes';
import { Preview } from './features/paper/screens/Preview';
import { QuestionEditor } from './features/paper/screens/QuestionEditor';
import { Schools } from './features/account/screens/Schools';
import { Settings } from './features/account/screens/Settings';
import { TemplatePicker } from './features/paper/screens/TemplatePicker';
import { useSync } from './features/sync/utils/useSync';
import { TabBar } from './ui/bits';
import { Feedback } from './ui/feedback';
import { UpdateBanner } from './ui/UpdateBanner';

function Screen({ path }: { path: string }) {
  const url = new URL(path, location.origin);
  const [a, b, c, d, e, f] = url.pathname.split('/').filter(Boolean);
  if (a === 'papers') return <Papers />;
  if (a === 'schools') return <Schools />;
  if (a === 'settings') return <Settings />;
  if (a === 'patch-notes') return <PatchNotes />;
  if (a === 'drafts') {
    if (b === 'new') return c ? <NewDraftClass schoolId={c} /> : <NewDraftSchool />;
    return <DraftList />;
  }
  if (a === 'draft' && b) {
    if (c === 'build') return <BuildDraft key={b} projectId={b} />;
    if (c === 'set' && d) {
      if (e === 'q' && f) return <BankEditor key={f} projectId={b} setId={d} id={f} />;
      return <SetScreen key={d} projectId={b} setId={d} />;
    }
    return <DraftScreen key={b} projectId={b} />;
  }
  if (a === 'new') {
    if (c) return <NewDetails key={c} schoolId={b} classId={c} />;
    if (b) return <PickClass schoolId={b} />;
    return <PickSchool />;
  }
  if (a === 'paper' && b) {
    if (c === 'add') return <TemplatePicker paperId={b} />;
    if (c === 'q' && d) return <QuestionEditor key={d} paperId={b} id={d} type={url.searchParams.get('type')} />;
    if (c === 'preview') return <Preview paperId={b} />;
    if (c === 'details') return <PaperDetails key={b} paperId={b} />;
    return <Builder key={b} paperId={b} />;
  }
  return <Home />;
}

const TAB_PATHS = ['/', '/papers', '/drafts', '/schools', '/settings'];

export function App() {
  const path = usePath();
  const { allowed } = useSync();
  const lang = useLang();
  return (
    <>
      {/* remounted when the language changes, so every string is read again */}
      <Fragment key={lang}>
        {allowed ? <Screen path={path} /> : <Login />}
        {allowed && TAB_PATHS.includes(path) && <TabBar path={path} />}
      </Fragment>
      <Feedback />
      <UpdateBanner />
    </>
  );
}
