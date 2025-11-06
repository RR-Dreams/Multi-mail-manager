# Multi-Inbox AI Mail Manager - Frontend Structure

## 📁 Folder Structure

```
src/
├── components/
│   ├── layout/
│   │   ├── Header.tsx           # Top navigation bar with user menu
│   │   ├── Sidebar.tsx          # Left sidebar navigation
│   │   └── DashboardLayout.tsx  # Main layout wrapper
│   ├── dashboard/
│   │   ├── EmailList.tsx        # Email list panel component
│   │   ├── EmailPreview.tsx     # Email preview/detail panel
│   │   └── SearchBar.tsx        # Search and filter controls
│   └── ui/                      # Shadcn UI components
├── context/
│   └── AppContext.tsx           # Global app state (auth, user)
├── hooks/
│   ├── use-toast.ts            # Toast notifications hook
│   └── use-mobile.tsx          # Mobile detection hook
├── lib/
│   └── utils.ts                # Utility functions (cn, etc.)
├── pages/
│   ├── Landing.tsx             # Landing page with hero & features
│   ├── Dashboard.tsx           # Main email dashboard
│   ├── ConnectEmail.tsx        # Manage connected accounts
│   ├── Settings.tsx            # Settings & filters
│   └── NotFound.tsx            # 404 page
├── services/
│   └── api.ts                  # API client & endpoints
├── App.tsx                     # Main app with routing
├── main.tsx                    # App entry point
└── index.css                   # Global styles & design system
```

## 🎨 Design System

All design tokens are defined in `src/index.css` and `tailwind.config.ts`:

- **Colors**: Primary (blue), Accent (purple), Success, Warning, Destructive
- **Gradients**: Primary gradient, Subtle background gradient
- **Shadows**: Soft, Medium, Glow effects
- **Animations**: Fade-in, Slide-in, Scale-in, Shimmer

## 🔌 API Integration

The app uses Axios for API calls. All endpoints are configured in `src/services/api.ts`:

### Available API Services:

1. **authAPI** - Authentication endpoints
2. **emailAPI** - Email management (fetch, read, star, delete)
3. **accountAPI** - Connected accounts management
4. **filterAPI** - Email filters CRUD
5. **notificationAPI** - Notification settings

### To Connect to Your Backend:

Update the `API_BASE_URL` in `src/services/api.ts` or set environment variable:

```bash
VITE_API_BASE_URL=https://mail.medamoove.live/api/v1
```

## 🔐 Authentication Flow

1. User clicks "Sign In with Google" on Landing page
2. Redirects to backend OAuth endpoint
3. Backend handles Google OAuth and returns auth token
4. Frontend stores token in localStorage
5. Protected routes check authentication via AppContext

## 📱 Responsive Design

- Mobile-first approach using Tailwind CSS
- Breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px)
- Sidebar collapses on mobile
- Email list and preview stack vertically on small screens

## 🎯 Key Features Implemented

✅ Landing page with hero section  
✅ Google OAuth integration (ready for backend)  
✅ Email dashboard with list and preview  
✅ Search and filter functionality  
✅ Connected accounts management  
✅ Settings page with filters  
✅ Notification preferences  
✅ Toast notifications  
✅ Loading states & skeleton loaders  
✅ Empty states  
✅ Dark/Light mode support  

## 🚀 Next Steps for Backend Integration

1. **Update API endpoints** in `src/services/api.ts` to match your backend routes
2. **Handle OAuth callback** - Add route to receive auth token after Google OAuth
3. **WebSocket integration** - For real-time email notifications
4. **Error handling** - Enhance error messages based on backend responses
5. **Testing** - Test all API endpoints with real data

## 💡 Usage Tips

### Adding New Pages:
1. Create component in `src/pages/`
2. Add route in `src/App.tsx`
3. Add navigation link in `src/components/layout/Sidebar.tsx`

### Creating Reusable Components:
1. Add to `src/components/`
2. Use design system tokens from `index.css`
3. Import and use across pages

### Modifying Design:
1. Update colors/gradients in `src/index.css`
2. Extend Tailwind config in `tailwind.config.ts`
3. Changes apply globally via semantic tokens

## 📦 Dependencies

- **React** - UI library
- **React Router** - Client-side routing
- **Tailwind CSS** - Styling
- **Shadcn UI** - Component library
- **Axios** - HTTP client
- **Lucide React** - Icons
- **TanStack Query** - Server state management
- **Sonner** - Toast notifications

## 🎨 Color Palette

**Light Mode:**
- Primary: Blue (#3B82F6)
- Accent: Purple (#8B5CF6)
- Background: Light gray (#FAFAFA)

**Dark Mode:**
- Primary: Blue (#3B82F6)
- Accent: Purple (#8B5CF6)
- Background: Dark navy (#0F1419)

All colors use HSL format for easy theming.
