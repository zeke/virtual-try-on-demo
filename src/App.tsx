import { useMemo, useState } from "react";
import "./App.css";

type ModelKey = "banana" | "gpt";

type ModelResult = {
  status: "idle" | "loading" | "success" | "error";
  outputUrl?: string;
  error?: string;
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function App() {
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [outfitFile, setOutfitFile] = useState<File | null>(null);

  const [banana, setBanana] = useState<ModelResult>({ status: "idle" });
  const [gpt, setGpt] = useState<ModelResult>({ status: "idle" });

  const personPreview = useMemo(
    () => (personFile ? URL.createObjectURL(personFile) : null),
    [personFile]
  );
  const outfitPreview = useMemo(
    () => (outfitFile ? URL.createObjectURL(outfitFile) : null),
    [outfitFile]
  );

  async function runModel(model: ModelKey, payload: { image_input: string[] }) {
    const setter = model === "banana" ? setBanana : setGpt;
    setter({ status: "loading" });

    try {
      const res = await fetch(`/api/ai/tryon/${model}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`Request failed (${res.status}). ${text}`);
      }

      const data = (await res.json()) as { output?: string };
      if (!data.output) throw new Error("No output returned");

      setter({ status: "success", outputUrl: data.output });
    } catch (e) {
      setter({
        status: "error",
        error: e instanceof Error ? e.message : "Unknown error",
      });
    }
  }

  async function onGenerateBoth() {
    setBanana({ status: "idle" });
    setGpt({ status: "idle" });

    if (!personFile || !outfitFile) {
      setBanana({ status: "error", error: "Please upload both images first." });
      setGpt({ status: "error", error: "Please upload both images first." });
      return;
    }

    const [personDataUrl, outfitDataUrl] = await Promise.all([
      fileToDataUrl(personFile),
      fileToDataUrl(outfitFile),
    ]);

    const payload = {
      image_input: [personDataUrl, outfitDataUrl],
    };

    await Promise.all([runModel("banana", payload), runModel("gpt", payload)]);
  }

  const isAnyLoading = banana.status === "loading" || gpt.status === "loading";

  const modelCards: Array<{
    key: ModelKey;
    title: string;
    caption: string;
    result: ModelResult;
  }> = [
    {
      key: "banana",
      title: "Nano Banana Pro",
      caption: "Fast and vivid",
      result: banana,
    },
    {
      key: "gpt",
      title: "GPT Image 1.5",
      caption: "Balanced and detailed",
      result: gpt,
    },
  ];

  return (
    <div className="appShell">
      <div className="bgBlobs" aria-hidden="true" />

      <header className="appHeader">
        <div className="appKicker">Does it look good?</div>
        <div className="titleRow">
          <h1 className="appTitle">Try-On Showdown</h1>
          <div className="burst" aria-hidden="true">
            POW!
          </div>
        </div>
        <p className="appSubtitle">
          Upload two images, then compare model results.
        </p>
      </header>

      <main className="appMain">
        <section className="panel panelLeft" aria-label="Inputs">
          <div className="panelTitleRow">
            <h2 className="panelTitle">Inputs</h2>
            <button
              className="btn btnPrimary"
              onClick={onGenerateBoth}
              disabled={isAnyLoading}
            >
              {isAnyLoading ? "Generating…" : "Generate"}
            </button>
          </div>

          <div className="uploadGrid">
            <div className="card uploadCard">
              <div className="cardHeader">
                <div className="cardTitle">Your photo</div>
                <div className="cardCaption">Front-facing works best</div>
              </div>
              <input
                className="fileInput"
                type="file"
                accept="image/*"
                onChange={(e) => setPersonFile(e.target.files?.[0] ?? null)}
              />
              {personPreview ? (
                <img
                  className="previewImage"
                  src={personPreview}
                  alt="Person preview"
                />
              ) : (
                <div className="emptyPreview">Upload an image to preview.</div>
              )}
            </div>

            <div className="card uploadCard">
              <div className="cardHeader">
                <div className="cardTitle">Outfit photo</div>
                <div className="cardCaption">Clear garment, flat lay ok</div>
              </div>
              <input
                className="fileInput"
                type="file"
                accept="image/*"
                onChange={(e) => setOutfitFile(e.target.files?.[0] ?? null)}
              />
              {outfitPreview ? (
                <img
                  className="previewImage"
                  src={outfitPreview}
                  alt="Outfit preview"
                />
              ) : (
                <div className="emptyPreview">Upload an image to preview.</div>
              )}
            </div>
          </div>

          <div className="hintRow">
            <div className="hintPill">
              Tip: higher-res images generate sharper try-ons.
            </div>
          </div>
        </section>

        <section className="panel panelRight" aria-label="Results">
          <div className="panelTitleRow">
            <h2 className="panelTitle">Results</h2>
            <div className="panelMeta">
              {isAnyLoading ? "Working…" : "Ready"}
            </div>
          </div>

          <div className="resultsGrid">
            {modelCards.map((m) => (
              <div
                key={m.key}
                className={`card resultCard ${
                  m.result.status === "loading" ? "isLoading" : ""
                }`}
              >
                <div className="resultHeader">
                  <div>
                    <div className="resultTitle">{m.title}</div>
                    <div className="resultCaption">{m.caption}</div>
                  </div>
                  <div
                    className={`statusPill status_${m.result.status}`}
                    aria-label={`Status: ${m.result.status}`}
                  >
                    {m.result.status}
                  </div>
                </div>

                {m.result.status === "idle" && (
                  <div className="resultBodyMuted">No result yet.</div>
                )}

                {m.result.status === "loading" && (
                  <div className="resultBody">Generating…</div>
                )}

                {m.result.status === "error" && (
                  <div className="resultError">{m.result.error}</div>
                )}

                {m.result.status === "success" && m.result.outputUrl && (
                  <div className="resultBody">
                    <div className="resultActions">
                      <a
                        className="btn btnGhost"
                        href={m.result.outputUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open full size
                      </a>
                    </div>
                    <img
                      className="resultImage"
                      src={m.result.outputUrl}
                      alt={`${m.title} result`}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
