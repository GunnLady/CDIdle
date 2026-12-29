import { useState } from "react";
import { createRoot } from "react-dom/client";
import AuthenticationPage from "../../../src/components/auth/AuthenticationPage";
import RecruitmentOfferDialog from "../../../src/components/heroes/RecruitmentOfferDialog";
import OnboardingPage from "../../../src/components/onboarding/OnboardingPage";
import { createRecruitRerollView } from "../../../src/domain/recruitmentPresentation";
import { makeHero } from "../../fixtures/game";
import "../../../src/index.css";

const params = new URLSearchParams(window.location.search);
const step = params.get("step") ?? "city";
const readOnly = params.get("readonly") === "1";
const candidates = Array.from({ length: 5 }, (_, index) => makeHero({
  id: `candidate-${index}`,
  name: `Novice ${index + 1}`,
  gender: index % 2 === 0 ? "Male" : "Female",
  baseStats: { str: 10 - index, agi: 4, end: 7, int: 3, wiz: 1, dex: 5, luk: 2 },
}));

function Harness() {
  const [mutationCount, setMutationCount] = useState(0);
  const [recruit, setRecruit] = useState(candidates[0]);
  const [rerolls, setRerolls] = useState(2);
  const record = async () => { setMutationCount((count) => count + 1); return true; };
  const content = step === "auth"
    ? <AuthenticationPage sessionLoading={false} onAuthenticate={async () => { await record(); }} />
    : step === "recruit"
      ? <RecruitmentOfferDialog
          candidate={recruit}
          editedName={recruit.name}
          heroCount={2}
          pendingAction={null}
          rerolls={createRecruitRerollView({ available: rerolls, progressSeconds: 0 }, 0)}
          readOnly={readOnly}
          blockReason={readOnly ? "Mode observateur" : undefined}
          onNameChange={(name) => setRecruit({ ...recruit, name })}
          onConfirm={() => { void record(); }}
          onCancel={() => { void record(); }}
          onReroll={() => { setRecruit(candidates[(candidates.findIndex(({ id }) => id === recruit.id) + 1) % candidates.length]); setRerolls(rerolls - 1); }}
          onChangeLook={() => setRecruit({ ...recruit, spriteIndex: ((recruit.spriteIndex ?? 0) + 1) % 10 })}
        />
      : <OnboardingPage
          candidates={step === "founders" ? candidates : []}
          pendingCityName={step === "founders" ? "Valbois" : ""}
          canMutate={!readOnly}
          mutationBlockReason={readOnly ? "Mode observateur" : undefined}
          onRequestCandidates={record}
          onConfirmFounders={record}
        />;
  return <>
    <output data-testid="mutation-count" className="sr-only">{mutationCount}</output>
    {content}
  </>;
}

createRoot(document.getElementById("root")!).render(<Harness />);
