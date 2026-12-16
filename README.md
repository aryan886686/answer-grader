# Answer Grader - AI-Powered Answer Sheet Evaluation

A full-stack Next.js application for automated answer sheet grading using AI. Upload question papers and answer sheets, get detailed AI-powered grading with marks allocation, grammatical error detection, content corrections, and PDF reports.

## Features

- 🔐 **Authentication**: NextAuth.js with Google OAuth + Email/Password
- 📄 **PDF Upload**: Question papers and answer sheets with text extraction
- 🤖 **AI Grading**: Anthropic Claude 3.5 Sonnet for intelligent evaluation
- 📊 **Detailed Reports**: Marks per question, grammatical errors, content corrections, expected answers
- 📑 **PDF Reports**: Downloadable graded reports with all feedback
- 👨‍💼 **Admin Panel**: User management, paper management, submission oversight, re-grading
- 🎨 **Modern UI**: Tailwind CSS with responsive design
- ☁️ **Vercel Ready**: Optimized for serverless deployment

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Auth**: NextAuth.js v4
- **Database**: MongoDB (via Mongoose)
- **AI**: Anthropic Claude API
- **PDF**: pdf-parse (extraction), pdf-lib (generation)
- **Styling**: Tailwind CSS
- **Validation**: Zod
- **Deployment**: Vercel

## Getting Started

### Prerequisites

1. **MongoDB Atlas** (free tier)
2. **Anthropic API Key** (from console.anthropic.com)
3. **Google OAuth Credentials** (optional, from Google Cloud Console)
4. **Node.js 18+**

### Environment Variables

Create a `.env.local` file with:

```env
# Database
MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/answer-grader?retryWrites=true&w=majority

# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-super-secret-key-generate-with-openssl-rand-base64-32

# Google OAuth (optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Anthropic API
ANTHROPIC_API_KEY=your-anthropic-api-key
```

### Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Creating an Admin User

1. Register a normal account via `/register`
2. In MongoDB Atlas, find the user in the `users` collection
3. Update the `role` field from `"user"` to `"admin"`
4. Sign out and sign back in to access `/admin`

## Project Structure

```
├── app/
│   ├── (dashboard)/          # User dashboard routes
│   │   ├── dashboard/        # Main dashboard
│   │   ├── upload/           # Upload answer sheets
│   │   ├── results/          # View grading results
│   │   └── settings/         # User settings
│   ├── (admin)/              # Admin panel routes
│   │   ├── page.tsx          # Admin dashboard
│   │   ├── users/            # User management
│   │   ├── papers/           # Question paper management
│   │   ├── submissions/      # All submissions overview
│   │   └── settings/         # System settings
│   ├── api/
│   │   ├── auth/             # NextAuth routes
│   │   ├── upload/           # File upload & grading
│   │   ├── results/          # Fetch grading results
│   │   ├── admin/            # Admin API
│   │   └── question-papers/  # Question paper CRUD
│   ├── layout.tsx            # Root layout
│   └── page.tsx              # Landing page
├── lib/
│   ├── db.ts                 # MongoDB connection & types
│   ├── auth.ts               # NextAuth configuration
│   ├── ai.ts                 # AI grading logic
│   ├── pdf.ts                # PDF extraction & generation
│   └── utils.ts              # Utility functions
├── middleware.ts             # Route protection
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.js
```

## Deployment to Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/yourusername/answer-grader.git
git push -u origin main
```

### 2. Import to Vercel

1. Go to [vercel.com](https://vercel.com)
2. Click "Add New Project"
3. Import your GitHub repository
4. Configure environment variables in Vercel dashboard:
   - `MONGODB_URI`
   - `NEXTAUTH_URL` (your Vercel URL, e.g., `https://your-app.vercel.app`)
   - `NEXTAUTH_SECRET`
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (if using Google OAuth)
   - `ANTHROPIC_API_KEY`
5. Deploy!

### 3. Update Google OAuth (if used)

In Google Cloud Console:
- Add your Vercel URL to "Authorized JavaScript origins"
- Add `https://your-app.vercel.app/api/auth/callback/google` to "Authorized redirect URIs"

### 4. MongoDB Atlas Network Access

Ensure your MongoDB Atlas cluster allows connections from Vercel:
- Go to Network Access in Atlas
- Add `0.0.0.0/0` (Allow from anywhere) or Vercel's IP ranges

## Usage Flow

### For Instructors (Admin)

1. Sign in as admin
2. Go to **Question Papers** → Upload a question paper PDF
3. AI extracts questions and marks automatically
4. Edit questions/marks if needed
5. Share the paper with students

### For Students

1. Sign up / Sign in
2. Go to **Upload Answer Sheet**
3. Select the question paper
4. Upload answer sheet PDF
5. Wait for AI grading (usually 30-60 seconds)
6. View detailed results with:
   - Marks per question
   - Grammatical errors highlighted
   - Content corrections with correct answers
   - Overall percentage and grade
7. Download PDF report

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/[...nextauth]` | NextAuth handlers |
| POST | `/api/upload` | Upload question paper or answer sheet |
| GET | `/api/results` | Get user's grading results |
| GET | `/api/results?submissionId=` | Get specific result |
| GET | `/api/question-papers` | List question papers |
| PUT | `/api/question-papers` | Update question paper questions |
| GET | `/api/admin?action=` | Admin stats/users/papers/submissions |
| PATCH | `/api/admin` | Admin actions (toggle role, regrade, etc.) |
| DELETE | `/api/admin` | Delete users/papers |

## Customization

### Change AI Provider

Edit `lib/ai.ts` to use a different AI provider:
- OpenAI GPT-4o
- Google Gemini
- Any compatible API

### Modify Grading Prompt

Update `buildGradingPrompt()` in `lib/ai.ts` to customize grading criteria.

### Add Question Types

Extend the `Question` interface in `lib/db.ts` and update the extraction logic.

## Troubleshooting

### PDF Text Extraction Issues

- Ensure PDFs are text-based (not scanned images)
- For scanned PDFs, add OCR preprocessing

### AI Grading Timeout

- Vercel has a 30s timeout for serverless functions
- For large papers, consider using a queue system (Upstash, BullMQ)

### MongoDB Connection Errors

- Verify `MONGODB_URI` is correct
- Check Network Access in Atlas allows Vercel IPs
- Ensure database user has read/write permissions

## License

MIT License - feel free to use for your projects!

## Support

For issues or questions, please open a GitHub issue.