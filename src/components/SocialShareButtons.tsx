interface SocialShareButtonsProps {
  shareId: string
  shareText?: string
}

export function SocialShareButtons({ 
  shareId, 
  shareText = 'I just got my AI-generated ugly Christmas jumper! 🎅🎄 Can you handle this festive chaos? #UglyJumperAI' 
}: SocialShareButtonsProps) {
  const shareUrl = `${window.location.origin}/share/${shareId}`

  function handleShare(platform: 'twitter' | 'facebook' | 'whatsapp') {
    let url = ''
    switch (platform) {
      case 'twitter':
        url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
          shareText
        )}&url=${encodeURIComponent(shareUrl)}`
        break
      case 'facebook':
        url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
          shareUrl
        )}`
        break
      case 'whatsapp':
        url = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`
        break
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      alert('Link copied to clipboard!')
    } catch {
      alert('Failed to copy link')
    }
  }

  return (
    <div className="card shareButtonsContainer">
      <p className="shareButtonsText">
        Share this result with your friends!
      </p>
      <div className="shareButtonsGrid">
        <button onClick={() => handleShare('twitter')} className="shareBtn shareBtnTwitter">
          Twitter
        </button>
        <button onClick={() => handleShare('facebook')} className="shareBtn shareBtnFacebook">
          Facebook
        </button>
        <button onClick={() => handleShare('whatsapp')} className="shareBtn shareBtnWhatsapp">
          WhatsApp
        </button>
        <button onClick={copyLink} className="shareBtn shareBtnCopy">
          Copy Link
        </button>
      </div>
    </div>
  )
}
