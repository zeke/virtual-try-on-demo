import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { AppLayout } from '../components/AppLayout'
import { PageHeader } from '../components/PageHeader'
import { useMetaTags } from '../hooks/useMetaTags'

// Types
type ShareData = {
  modelKey: string
  modelTitle: string
  resultUrl: string
  createdAt: string
  personImageUrl: string
  outfitImageUrl: string
  resultImageUrl: string
}

type ShareLoaderData = ShareData & {
  shareId: string
}

// Route definition
export const Route = createFileRoute('/share/$shareId')({
  loader: async ({ params }: { params: { shareId: string } }) => {
    const response = await fetch(`/api/share/${params.shareId}`)
    
    if (!response.ok) {
      // Redirect to home if share not found
      throw redirect({ to: '/' })
    }
    
    const data = await response.json() as ShareData
    return { ...data, shareId: params.shareId } as ShareLoaderData
  },

  component: ShareRoute,
})

// Main component
function ShareRoute() {
  const data = Route.useLoaderData() as ShareLoaderData

  // Set meta tags dynamically using custom hook
  const shareUrl = `${window.location.origin}/share/${data.shareId}`
  const title = 'I just tried on this outfit using AI! 🎅 Try it yourself!'
  const description = 'See how I look in this outfit using AI-powered virtual try-on.'

  useMetaTags({
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogImage: data.resultImageUrl,
    ogUrl: shareUrl,
    ogType: 'website',
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: data.resultImageUrl,
  })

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
              <div className="statusPill status_success" aria-label="Status: success">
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
  )
}
