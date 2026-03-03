# Spotify 3D Visualiser

An immersive, shader-powered 3D Spotify music visualizer built with Three.js, TypeScript, and Supabase. Experience your Spotify library in a high-performance 3D environment with dynamic animations and real-time playback synchronization.

## ✨ Key Features

- **Immersive 3D Grid**: A high-performance 3D environment featuring hundreds of album covers rendered using GPU-accelerated instanced meshes.
- **Real-time Synchronization**: Tracks your current Spotify playback and highlights the active song in the 3D space.
- **Shader-Powered Visuals**: Custom GLSL shaders handle UV mapping, vibrancy enhancement, and dynamic blending for a premium look.
- **Smooth Navigation**: Integrated with Lenis for buttery-smooth scrolling and custom drag/pan physics.
- **Spotify Integration**: Full OAuth flow via Supabase for secure access to your listening data.
- **Responsive Design**: Optimized for both desktop and mobile devices with adaptive geometry and controls.

## 🚀 Tech Stack

- **Core**: [Three.js](https://threejs.org/) (3D Rendering), [TypeScript](https://www.typescriptlang.org/)
- **Build System**: [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Animations**: [GSAP](https://gsap.com/)
- **Auth & Backend**: [Supabase](https://supabase.com/)
- **APIs**: [Spotify Web API](https://developer.spotify.com/documentation/web-api)
- **Deployment**: [Vercel](https://vercel.com/)

## 🛠️ Prerequisites

- Node.js (v18 or higher)
- npm or pnpm
- A Spotify Developer account
- A Supabase project

## 📦 Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/ChinmayHarish/spotify-visualiser.git
cd spotify-visualiser
```

### 2. Install dependencies
```bash
npm install
```

### 3. Environment Setup
Create a `.env` file in the root directory and add your credentials:
```env
VITE_SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

### 4. Spotify Dashboard Configuration
1. Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. Create an app and add the following Redirect URIs:
   - `http://localhost:5173/` (for local development)
   - `https://your-vercel-domain.vercel.app/` (for production)
3. Ensure you have "Web Playback SDK" enabled if you plan to use advanced player features.

### 5. Supabase Configuration
1. In your Supabase project, go to **Authentication > Providers > Spotify**.
2. Enter your Spotify Client ID and Secret.
3. Add your Vercel URL to the **Site URL** and **Redirect URIs** in the Supabase Auth settings.

### 6. Run the application
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) to view the app.

## 🏗️ Architecture

```
├── src/
│   ├── shaders/          # GLSL vertex and fragment shaders
│   ├── types/            # TypeScript interface definitions
│   ├── main.ts           # App entry point and auth orchestration
│   ├── canvas.ts         # Three.js scene setup and render loop
│   ├── planes.ts         # 3D grid logic and instanced mesh management
│   ├── spotify.ts        # Spotify API wrapper
│   ├── player.ts         # Playback state and UI synchronization
│   ├── supabaseClient.ts # Supabase initialization
│   └── style.css         # Global styles and animations
├── index.html            # Main HTML structure
└── vite.config.js        # Vite configuration with GLSL optimization
```

### Visual Engine
The app uses an **Instanced Mesh** for the song cards, allowing for thousands of planes to be rendered in a single draw call. The `fragment.glsl` shader handles the "atlas" texture lookups, where multiple album covers are packed into a single texture for performance.

### Authentication Flow
1. User clicks "Connect with Spotify".
2. Supabase redirects to Spotify for permission.
3. Spotify redirects back to the app with an OAuth token.
4. `main.ts` handles the session recovery and initializes the 3D scene.

## 🚢 Deployment

The project is optimized for **Vercel**. 

```bash
# Build for production
npm run build

# Deploy via Vercel CLI
vercel --prod
```

Ensure the environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are set in the Vercel dashboard.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📜 License

MIT License - feel free to use this project for your own purposes!
