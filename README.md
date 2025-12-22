# Virtual Try-On

A simple virtual try-on demo:

- Frontend: React + Vite
- Backend: Cloudflare Worker (Hono)
- Image generation: Replicate (two model endpoints)
- API Gateway: Cloudflare AI Gateway

## Endpoints

- `POST /api/ai/tryon/banana` - Uses Google's nano-banana-pro model
- `POST /api/ai/tryon/gpt` - Uses OpenAI's gpt-image-1.5 model

Both expect JSON:

- `image_input`: array of **two** images as data URLs (`string[]`)
- `prompt` (optional): custom prompt

## Requirements

- Node.js (v18 or later recommended)
- A Cloudflare account with Workers access
- A Replicate API token ([Get one here](https://replicate.com/account/api-tokens))
- A Cloudflare AI Gateway configured ([Setup guide](https://developers.cloudflare.com/ai-gateway/))

## Environment Variables

This project requires three environment variables:

| Variable | Description | Where to Find |
|----------|-------------|---------------|
| `REPLICATE_API_TOKEN` | Your Replicate API token | [Replicate Account Settings](https://replicate.com/account/api-tokens) |
| `CF_ACCOUNT_ID` | Your Cloudflare Account ID | Cloudflare Dashboard > Workers & Pages > Overview (right sidebar) |
| `CF_AI_GATEWAY_ID` | Your AI Gateway ID/name | Cloudflare Dashboard > AI > AI Gateway > Your Gateway name |

## Local Development

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Set up environment variables:**

   Copy the example file and fill in your actual values:
   ```bash
   cp .env.example .env
   ```

   Edit `.env` and add your actual tokens:
   ```
   REPLICATE_API_TOKEN=your_actual_token
   CF_ACCOUNT_ID=your_actual_account_id
   CF_AI_GATEWAY_ID=your_actual_gateway_id
   ```

   **Important:** Never commit `.env` to git - it contains your secrets!

3. **Start the development server:**

   ```bash
   npm run dev
   ```

   Open the Vite URL it prints (usually `http://localhost:5173`).

## Build

```bash
npm run build
```

## Deploy to Cloudflare Workers

1. **Set secrets for production:**

   You need to set all three values as Worker secrets:

   ```bash
   npx wrangler secret put REPLICATE_API_TOKEN
   # Enter your Replicate token when prompted

   npx wrangler secret put CF_ACCOUNT_ID
   # Enter your Cloudflare Account ID when prompted

   npx wrangler secret put CF_AI_GATEWAY_ID
   # Enter your AI Gateway ID when prompted
   ```

2. **Deploy:**

   ```bash
   npm run deploy
   ```

## Security Notes

- Never commit `.env` or `.dev.vars` files to git
- Always use `wrangler secret put` for production secrets
- Rotate any tokens that were accidentally committed to git
- The `.gitignore` is configured to exclude secret files automatically

## License

MIT License - see [LICENSE](LICENSE) file for details.
