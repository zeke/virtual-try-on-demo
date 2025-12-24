import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { AppLayout } from "../components/AppLayout";
import { PageHeader } from "../components/PageHeader";
import { fetchShareData } from "@/server/share";

// Types
type ShareData = {
  modelKey: string;
  modelTitle: string;
  resultUrl: string;
  createdAt: string;
  personImageUrl: string;
  outfitImageUrl: string;
  resultImageUrl: string;
};

type ShareLoaderData = ShareData & {
  shareId: string;
};

// Route definition
export const Route = createFileRoute("/share/$shareId")({
  loader: async ({ params }: { params: { shareId: string } }) => {
    const data = await fetchShareData({ data: params.shareId });

    if (!data) {
      throw redirect({ to: "/" });
    }

    return { ...data, shareId: params.shareId } as ShareLoaderData;
  },

  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [] };
    
    const title = "I just tried on this outfit using AI! 🎅 Try it yourself!";
    const description = "See how I look in this outfit using AI-powered virtual try-on.";
    
    return {
      meta: [
        { title },
        { name: "description", content: description },
        
        // Open Graph tags for rich social media previews
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: loaderData.resultImageUrl },
        { property: "og:type", content: "website" },
        
        // Twitter Card tags for Twitter/X previews
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: loaderData.resultImageUrl },
      ],
    };
  },

  component: ShareRoute,
});

// Main component
function ShareRoute() {
  const data = Route.useLoaderData() as ShareLoaderData;

  return (
    <AppLayout>
      <PageHeader
        kicker="Shared Result"
        title="Virtual Try-On Result"
        subtitle={`Generated with ${data.modelTitle}`}
      />

      <main className="appMain">
        <section className="panel panelLeft" aria-label="Input Images">
          <div className="panelTitleRow">
            <h2 className="panelTitle">Inputs</h2>
          </div>

          <div className="uploadGrid">
            <div className="card uploadCard">
              <div className="cardHeader">
                <div className="cardTitle">Your photo</div>
                <div className="cardCaption">Original image</div>
              </div>
              <img
                className="previewImage"
                src={data.personImageUrl}
                alt="Original person"
              />
            </div>

            <div className="card uploadCard">
              <div className="cardHeader">
                <div className="cardTitle">Outfit</div>
                <div className="cardCaption">Dress used</div>
              </div>
              <img
                className="previewImage"
                src={data.outfitImageUrl}
                alt="Outfit"
              />
            </div>
          </div>
        </section>

        <section className="panel panelRight" aria-label="Result">
          <div className="panelTitleRow">
            <h2 className="panelTitle">Result</h2>
            <div className="panelMeta">Shared</div>
          </div>

          <div className="card resultCard">
            <div className="resultHeader">
              <div>
                <div className="resultTitle">{data.modelTitle}</div>
                <div className="resultCaption">AI-powered virtual try-on</div>
              </div>
              <div
                className="statusPill status_success"
                aria-label="Status: success"
              >
                success
              </div>
            </div>

            <div className="resultBody">
              <div className="resultActions">
                <a
                  className="btn btnGhost"
                  href={data.resultImageUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open full size
                </a>
              </div>
              <img
                className="resultImage"
                src={data.resultImageUrl}
                alt="Virtual try-on result"
              />
            </div>
          </div>

          {/* CTA button */}
          <Link to="/" className="btn btnPrimary shareCTA">
            ✨ Create Your Own Try-On
          </Link>
        </section>
      </main>
    </AppLayout>
  );
}
