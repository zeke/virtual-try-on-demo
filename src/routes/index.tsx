import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "../components/AppLayout";
import { PageHeader } from "../components/PageHeader";
import { hc } from "hono/client";
import { AppType } from "./api.$";
import { fetchGenerationCount } from "@/server/generationCount";
import { validateImageFile } from "@/utils/validation";

type GenerationData = {
  count: number;
  limit: number;
  limitReached: boolean;
};

export const Route = createFileRoute("/")({
  loader: async () => {
    try {
      const response = (await fetchGenerationCount()) as GenerationData;
      if (!response) {
        return { count: 0, limit: 75, limitReached: false };
      }
      return response;
    } catch (e) {
      console.error("Failed to fetch generation count:", e);
      return { count: 0, limit: 75, limitReached: false };
    }
  },
  component: App,
});

type ModelResult = {
  status: "idle" | "loading" | "success" | "error";
  outputUrl?: string;
  error?: string;
  shareUrl?: string;
  isSharing?: boolean;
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
  const generationData = Route.useLoaderData();
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [outfitFile, setOutfitFile] = useState<File | null>(null);
  const [personDataUrl, setPersonDataUrl] = useState<string | null>(null);
  const [outfitDataUrl, setOutfitDataUrl] = useState<string | null>(null);
  const [userApiKey, setUserApiKey] = useState<string>("");
  const [limitReached, setLimitReached] = useState<boolean>(
    generationData.limitReached
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_generationCount, setGenerationCount] = useState<number>(
    generationData.count
  );

  const [result, setResult] = useState<ModelResult>({ status: "idle" });

  const personPreview = useMemo(
    () => (personFile ? URL.createObjectURL(personFile) : null),
    [personFile]
  );
  const outfitPreview = "/santa.png";

  useEffect(() => {
    async function loadDefaultDress() {
      try {
        const response = await fetch("/santa.png");
        const blob = await response.blob();
        const file = new File([blob], "santa.png", {
          type: "image/jpeg",
        });
        setOutfitFile(file);
      } catch (e) {
        console.error("Failed to load default dress:", e);
      }
    }
    loadDefaultDress();
  }, []);

  const client = hc<AppType>("/");

  async function runModel(pDataUrl: string, oDataUrl: string) {
    setResult({ status: "loading" });

    try {
      const payload: { image_input: string[]; userApiKey?: string } = {
        image_input: [pDataUrl, oDataUrl],
      };

      // Include user API key if provided
      if (userApiKey) {
        payload.userApiKey = userApiKey;
      }

      const res = await client.api.ai.tryon.seedream.$post({
        json: payload,
      });

      if (!res.ok) {
        if (res.status === 429) {
          const data = (await res
            .json()
            .catch(() => ({ error: "Generation limit reached" }))) as {
            error: string;
            limitReached?: boolean;
          };
          setLimitReached(true);
          // Update the generation count to reflect the current state
          setGenerationCount(75);
          throw new Error(data.error);
        }
        const text = await res.text().catch(() => "");
        throw new Error(`Request failed (${res.status}). ${text}`);
      }

      const data = (await res.json()) as { output?: string };
      if (!data.output) throw new Error("No output returned");

      setResult({ status: "success", outputUrl: data.output });
      // Increment generation count after successful generation
      setGenerationCount((prev) => prev + 1);
    } catch (e) {
      setResult({
        status: "error",
        error: e instanceof Error ? e.message : "Unknown error",
      });
    }
  }

  async function onGenerate() {
    setResult({ status: "idle" });

    if (!personFile || !outfitFile) {
      setResult({ status: "error", error: "Please upload your photo first." });
      return;
    }

    const [pDataUrl, oDataUrl] = await Promise.all([
      fileToDataUrl(personFile),
      fileToDataUrl(outfitFile),
    ]);

    setPersonDataUrl(pDataUrl);
    setOutfitDataUrl(oDataUrl);

    await runModel(pDataUrl, oDataUrl);
  }

  async function onShare() {
    if (!result.outputUrl || !personDataUrl || !outfitDataUrl) return;

    setResult({ ...result, isSharing: true });

    try {
      const response = await client.api.share.$post({
        json: {
          modelKey: "seedream",
          modelTitle: "Seedream 4.5",
          resultUrl: result.outputUrl,
          personImage: personDataUrl,
          outfitImage: outfitDataUrl,
        },
      });

      if (!response.ok) throw new Error("Failed to create share");

      const data = await response.json();
      setResult({ ...result, shareUrl: data.shareUrl, isSharing: false });

      // Open Twitter intent with the share URL
      const shareText =
        "I just tried on this outfit using AI! 🎅 Try it yourself!";
      const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(data.shareUrl)}`;
      window.open(twitterUrl, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.error("Share error:", e);
      setResult({ ...result, isSharing: false });
      alert("Failed to create share link. Please try again.");
    }
  }

  const isLoading = result.status === "loading";

  return (
    <AppLayout>
      <PageHeader
        kicker="Does it look good?"
        title="Virtual Try-On"
        subtitle="Upload your photo and see how you look in our signature dress!"
      />

      {limitReached && (
        <div
          style={{
            padding: "16px",
            background: "#fef3c7",
            borderRadius: "8px",
            marginBottom: "20px",
          }}
        >
          <h3
            style={{ margin: "0 0 8px 0", fontSize: "16px", color: "#92400e" }}
          >
            Generation Limit Reached
          </h3>
          <p
            style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#78350f" }}
          >
            The free generation limit has been reached. To continue, please
            provide your own Replicate API key.
          </p>
          <div style={{ marginBottom: "8px" }}>
            <label
              htmlFor="apiKeyInput"
              style={{
                display: "block",
                fontSize: "14px",
                fontWeight: "600",
                marginBottom: "4px",
                color: "#78350f",
              }}
            >
              Your Replicate API Key:
            </label>
            <input
              id="apiKeyInput"
              type="password"
              placeholder="r8_..."
              value={userApiKey}
              onChange={(e) => setUserApiKey(e.target.value)}
              style={{
                width: "100%",
                padding: "8px 12px",
                border: "1px solid #d97706",
                borderRadius: "6px",
                fontSize: "14px",
                fontFamily: "monospace",
              }}
            />
          </div>
          <p style={{ margin: "0", fontSize: "12px", color: "#78350f" }}>
            Get your API key at{" "}
            <a
              href="https://replicate.com/account/api-tokens"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#0369a1", textDecoration: "underline" }}
            >
              replicate.com/account/api-tokens
            </a>
          </p>
        </div>
      )}

      <main className="appMain">
        <section className="panel panelLeft" aria-label="Inputs">
          <div className="panelTitleRow">
            <h2 className="panelTitle">Inputs</h2>
            <button
              className="btn btnPrimary"
              onClick={onGenerate}
              disabled={isLoading}
            >
              {isLoading ? "Generating…" : "Generate"}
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
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const validation = validateImageFile(file);
                    if (!validation.valid) {
                      setResult({ status: "error", error: validation.error });
                      e.target.value = "";
                      return;
                    }
                    setPersonFile(file);
                  } else {
                    setPersonFile(null);
                  }
                }}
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
                <div className="cardTitle">Outfit (Default Dress)</div>
                <div className="cardCaption">Using our signature dress</div>
              </div>
              <img
                className="previewImage"
                src={outfitPreview}
                alt="Default dress"
              />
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
            <h2 className="panelTitle">Result</h2>
            <div className="panelMeta">{isLoading ? "Working…" : "Ready"}</div>
          </div>

          <div className="">
            <div
              className={`card resultCard ${
                result.status === "loading" ? "isLoading" : ""
              }`}
            >
              <div className="resultHeader">
                <div>
                  <div className="resultTitle">Seedream 4.5</div>
                  <div className="resultCaption">AI-powered virtual try-on</div>
                </div>
                <div
                  className={`statusPill status_${result.status}`}
                  aria-label={`Status: ${result.status}`}
                >
                  {result.status}
                </div>
              </div>

              {result.status === "idle" && (
                <div className="resultBodyMuted">No result yet.</div>
              )}

              {result.status === "loading" && (
                <div className="resultBody">Generating…</div>
              )}

              {result.status === "error" && (
                <div className="resultError">{result.error}</div>
              )}

              {result.status === "success" && result.outputUrl && (
                <div className="resultBody">
                  <div className="resultActions">
                    <a
                      className="btn btnGhost"
                      href={result.outputUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open full size
                    </a>
                    <button
                      className="btn btnPrimary"
                      onClick={onShare}
                      disabled={result.isSharing}
                      style={{ marginLeft: "8px" }}
                    >
                      {result.isSharing
                        ? "Sharing..."
                        : result.shareUrl
                          ? "Share on Twitter"
                          : "Share on Twitter"}
                    </button>
                  </div>
                  <img
                    className="resultImage"
                    src={result.outputUrl}
                    alt="Virtual try-on result"
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </AppLayout>
  );
}

export default App;
