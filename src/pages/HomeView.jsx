import React, { useState, useEffect } from 'react';
import {
  Play,
  Heart,
  ArrowDownToLine,
  Flame,
  Sparkles,
  Disc,
  Globe,
  Trophy,
  Loader2,
  Headphones,
  Zap,
  TrendingUp,
  Radio,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { getCuratedPlaylistById } from '../data/curatedPlaylists';
import { apiBridge } from '../services/apiBridge';

const TRENDING_INDIA = [
  {
    id: 'in_top_50',
    title: 'Top 50 - India',
    subtitle: 'Daily official update of the most played tracks in India right now.',
    badge: '#1 IN INDIA',
    badgeColor: 'bg-orange-500/90 text-white',
    cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&auto=format&fit=crop&q=80',
    query: 'Top 50 India Songs 2026',
  },
  {
    id: 'in_top_100',
    title: 'Top 100 - India',
    subtitle: 'The full top 100 most played tracks across India updated daily.',
    badge: 'TOP 100 INDIA',
    badgeColor: 'bg-orange-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&auto=format&fit=crop&q=80',
    query: 'Top 100 India Songs 2026',
  },
  {
    id: 'in_hot_hindi',
    title: 'Hot Hits Hindi',
    subtitle: 'Top Bollywood blockbusters, viral melodies & Hindi pop anthems.',
    badge: 'TRENDING HINDI',
    badgeColor: 'bg-rose-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&auto=format&fit=crop&q=80',
    query: 'Hot Hits Hindi Bollywood Top Hits',
  },
  {
    id: 'in_punjabi_fire',
    title: 'Punjabi 101 / Punjabi Fire',
    subtitle: 'Karan Aujla, Diljit Dosanjh, AP Dhillon, Sidhu Moosewala & more.',
    badge: 'PUNJABI HITS',
    badgeColor: 'bg-amber-500/90 text-black',
    cover: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=400&auto=format&fit=crop&q=80',
    query: 'Punjabi Top Hits Karan Aujla Diljit Dosanjh',
  },
  {
    id: 'in_bollywood_butter',
    title: 'Bollywood Butter & Romance',
    subtitle: 'Soul-stirring romantic hits by Arijit Singh, Pritam & Sachin-Jigar.',
    badge: 'ROMANCE',
    badgeColor: 'bg-pink-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=400&auto=format&fit=crop&q=80',
    query: 'Bollywood Romantic Songs Arijit Singh',
  },
  {
    id: 'in_indie_discoveries',
    title: 'Indie India Discoveries',
    subtitle: 'Prateek Kuhad, Anuv Jain, Jasleen Royal & independent singer-songwriters.',
    badge: 'INDIE',
    badgeColor: 'bg-teal-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=400&auto=format&fit=crop&q=80',
    query: 'Indie India Best Songs Prateek Kuhad Anuv Jain',
  },
  {
    id: 'in_south_blockbusters',
    title: 'South Cinema Blockbusters',
    subtitle: 'Top Telugu, Tamil & Malayalam chartbusters by Anirudh & DSP.',
    badge: 'SOUTH HITS',
    badgeColor: 'bg-yellow-500/90 text-black',
    cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&auto=format&fit=crop&q=80',
    query: 'South Indian Top Hits Telugu Tamil Songs',
  },
];

const TRENDING_WORLD = [
  {
    id: 'world_top_50',
    title: 'Top 50 - Global',
    subtitle: 'The daily update of the most played tracks worldwide right now.',
    badge: 'GLOBAL #1',
    badgeColor: 'bg-blue-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&auto=format&fit=crop&q=80',
    query: 'Top 50 Global Songs 2026',
  },
  {
    id: 'world_top_100',
    title: 'Top 100 - Global',
    subtitle: 'The full top 100 most played tracks worldwide right now.',
    badge: 'TOP 100 GLOBAL',
    badgeColor: 'bg-blue-700/90 text-white',
    cover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&auto=format&fit=crop&q=80',
    query: 'Top 100 Global Songs 2026',
  },
  {
    id: 'world_billboard_100',
    title: 'Billboard Hot 100 Hits',
    subtitle: 'The definitive ranking of the most popular songs globally.',
    badge: 'HOT 100',
    badgeColor: 'bg-emerald-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=400&auto=format&fit=crop&q=80',
    query: 'Billboard Hot 100 Top Songs',
  },
  {
    id: 'world_todays_top',
    title: "Today's Global Hits",
    subtitle: 'Lady Gaga, Bruno Mars, Sabrina Carpenter, Billie Eilish & mega hits.',
    badge: 'MEGA HITS',
    badgeColor: 'bg-purple-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=400&auto=format&fit=crop&q=80',
    query: "Today's Top Hits 2025 Worldwide",
  },
  {
    id: 'world_viral_50',
    title: 'Viral 50 - Global',
    subtitle: 'Trending songs taking over TikTok, Instagram Reels & global feeds.',
    badge: 'VIRAL',
    badgeColor: 'bg-fuchsia-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1526478806334-5fd488fcaabc?w=400&auto=format&fit=crop&q=80',
    query: 'Viral 50 Global Hits Trending',
  },
  {
    id: 'world_dance_edm',
    title: 'Global Dance & Electronic',
    subtitle: 'Peak-time festival anthems, house, techno & electronic energy.',
    badge: 'EDM / DANCE',
    badgeColor: 'bg-cyan-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1571266028243-3716f02d2d2e?w=400&auto=format&fit=crop&q=80',
    query: 'Top EDM Dance Hits 2025',
  },
  {
    id: 'world_pop_rising',
    title: 'Pop Rising International',
    subtitle: 'Fresh breakthroughs and the next generation of global pop.',
    badge: 'POP RISING',
    badgeColor: 'bg-rose-500/90 text-white',
    cover: 'https://images.unsplash.com/photo-1520523839898-507121c432be?w=400&auto=format&fit=crop&q=80',
    query: 'Pop Rising Global Top Songs',
  },
];

const TOP_CHARTS = [
  {
    id: 'chart_top_100',
    title: 'Top 100 Most Streamed',
    subtitle: 'The 100 biggest songs in history with over 2 Billion streams each.',
    badge: 'TOP 100 ALL-TIME',
    badgeColor: 'bg-amber-400 text-black font-black',
    cover: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=400&auto=format&fit=crop&q=80',
    query: 'Top 100 Most Streamed Songs All Time',
  },
  {
    id: 'chart_top_50_trending',
    title: 'Top 50 Trending Right Now',
    subtitle: 'The fastest climbing songs this week gaining millions of streams.',
    badge: 'TOP 50 CLIMBING',
    badgeColor: 'bg-red-500/90 text-white font-black',
    cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=400&auto=format&fit=crop&q=80',
    query: 'Top 50 Trending Songs Right Now',
  },
  {
    id: 'chart_top_50_hiphop',
    title: 'Top 50 Hip-Hop & Rap',
    subtitle: 'Kendrick Lamar, Drake, Travis Scott, Future, Eminem & heavyweight bars.',
    badge: 'TOP 50 RAP',
    badgeColor: 'bg-stone-700/90 text-white',
    cover: 'https://images.unsplash.com/photo-1509783236416-c9ad59bae472?w=400&auto=format&fit=crop&q=80',
    query: 'Top 50 Hip Hop Rap Hits',
  },
  {
    id: 'chart_top_50_rock',
    title: 'Top 50 Rock Classics',
    subtitle: 'Queen, Nirvana, Linkin Park, AC/DC, Coldplay & timeless guitar riffs.',
    badge: 'TOP 50 ROCK',
    badgeColor: 'bg-zinc-800 text-white',
    cover: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=400&auto=format&fit=crop&q=80',
    query: 'Top 50 Rock Classics Anthems',
  },
  {
    id: 'chart_top_50_lofi',
    title: 'Top 50 Lo-Fi Beats & Chill',
    subtitle: 'Peaceful instrumental chillhop beats to code, study & de-stress.',
    badge: 'TOP 50 LO-FI',
    badgeColor: 'bg-indigo-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400&auto=format&fit=crop&q=80',
    query: 'Top 50 Lofi Chillhop Beats To Study To',
  },
  {
    id: 'chart_top_50_rnb',
    title: 'Top 50 R&B & Neo-Soul',
    subtitle: 'Silky smooth modern R&B, midnight slow jams and soulful melodies.',
    badge: 'TOP 50 R&B',
    badgeColor: 'bg-violet-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1514306191717-452ec28c7814?w=400&auto=format&fit=crop&q=80',
    query: 'Top 50 Modern RnB Soul Hits',
  },
];

const RECOMMENDED_MOODS = [
  {
    id: 'mood_focus',
    title: 'Deep Focus & Coding Flow',
    subtitle: 'Ambient electronica and binaural soundscapes for 100% productivity.',
    badge: 'FOCUS',
    badgeColor: 'bg-slate-700/90 text-white',
    cover: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&auto=format&fit=crop&q=80',
    query: 'Deep Focus Ambient Music For Coding Study',
  },
  {
    id: 'mood_workout',
    title: 'Beast Mode Workout',
    subtitle: 'High-BPM adrenaline fuel to smash through your limits in the gym.',
    badge: 'ENERGY',
    badgeColor: 'bg-red-600/90 text-white',
    cover: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=400&auto=format&fit=crop&q=80',
    query: 'Workout Music Motivation Beast Mode',
  },
  {
    id: 'mood_drive',
    title: 'Late Night City Drive',
    subtitle: 'Mellow synthwave, smooth retro electronics and midnight reflection.',
    badge: 'CHILL DRIVE',
    badgeColor: 'bg-purple-800/90 text-white',
    cover: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?w=400&auto=format&fit=crop&q=80',
    query: 'Late Night Drive Synthwave Chill Songs',
  },
  {
    id: 'mood_coffee',
    title: 'Coffee & Mellow Morning',
    subtitle: 'Warm acoustic covers, soft morning jazz and peaceful cafe vibes.',
    badge: 'MORNING',
    badgeColor: 'bg-amber-700/90 text-white',
    cover: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=400&auto=format&fit=crop&q=80',
    query: 'Coffee Shop Acoustic Morning Vibes',
  },
  {
    id: 'mood_party',
    title: 'Weekend Party Starter',
    subtitle: 'Floor-filling club bangers guaranteed to turn any room up.',
    badge: 'PARTY',
    badgeColor: 'bg-pink-500/90 text-white',
    cover: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&auto=format&fit=crop&q=80',
    query: 'Party Songs Dance Hits Weekend',
  },
  {
    id: 'mood_sleep',
    title: 'Peaceful Sleep & Rain',
    subtitle: 'Tranquil ambient drones, gentle rain and soft piano to drift away.',
    badge: 'SLEEP',
    badgeColor: 'bg-blue-900/90 text-white',
    cover: 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?w=400&auto=format&fit=crop&q=80',
    query: 'Sleep Relaxing Music Rain Piano',
  },
];

export default function HomeView({ setView, setSelectedPlaylistId, onSearch }) {
  const { playlists, likedSongs, downloadedTracks } = useLibrary();
  const { playTrack } = usePlayer();

  const [activeFilter, setActiveFilter] = useState('all');
  const [loadingCardId, setLoadingCardId] = useState(null);
  const [homeCharts, setHomeCharts] = useState({});
  const [isRefreshingHome, setIsRefreshingHome] = useState(false);

  const fetchHomeCharts = async (forceFresh = false) => {
    if (forceFresh) setIsRefreshingHome(true);
    try {
      const data = await apiBridge.getHomeCharts(forceFresh);
      if (data && typeof data === 'object') {
        setHomeCharts(data);
      }
    } catch (e) {
      console.warn('Could not load live home charts:', e);
    } finally {
      setIsRefreshingHome(false);
    }
  };

  useEffect(() => {
    fetchHomeCharts(false);
  }, []);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const handleCardClick = (card) => {
    setView('playlist', card.id);
  };

  const handlePlayCard = async (e, card) => {
    e.stopPropagation();
    setLoadingCardId(card.id);
    try {
      // 1. Try to fetch live dynamic chart with full 50-100 real songs
      const chart = await apiBridge.getChart(card.id);
      if (chart && chart.tracks && chart.tracks.length > 0) {
        playTrack(chart.tracks[0], chart.tracks);
        return;
      }
      // 2. Fallback to query
      if (card.query) {
        const results = await apiBridge.searchTracks(card.query, 30);
        if (results && results.length > 0) {
          playTrack(results[0], results);
        }
      }
    } catch (err) {
      console.warn('Error playing live chart card:', err);
    } finally {
      setLoadingCardId(null);
    }
  };

  const renderCardGrid = (items) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 sm:gap-4">
      {items.map((card) => {
        const isLoadingThis = loadingCardId === card.id;
        const live = homeCharts[card.id];
        const cover = live?.cover || card.cover;
        const title = live?.title || card.title;
        const subtitle = live?.subtitle || card.subtitle;
        const badge = live?.badge || card.badge;
        const badgeColor = live?.badgeColor || card.badgeColor;

        return (
          <div
            key={card.id}
            onClick={() => handleCardClick(card)}
            className="group bg-[#181818] hover:bg-[#282828] p-3 sm:p-3.5 rounded-xl cursor-pointer transition-all duration-200 relative flex flex-col hover:shadow-xl hover:-translate-y-1"
          >
            {/* Cover art container */}
            <div className="relative mb-3 aspect-square rounded-lg overflow-hidden shadow-lg bg-[#222]">
              <img
                src={cover}
                alt={title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />

              {/* Badge */}
              {badge && (
                <div
                  className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shadow-md backdrop-blur-md ${badgeColor}`}
                >
                  {badge}
                </div>
              )}

              {/* YouTube Music style Floating Green Play Button */}
              <button
                onClick={(e) => handlePlayCard(e, card)}
                disabled={isLoadingThis}
                className="absolute bottom-2 right-2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.85)] border border-black/20 hover:scale-110 active:scale-90 transition-transform duration-150 z-20 cursor-pointer"
                title={`Play ${title}`}
              >
                {isLoadingThis ? (
                  <Loader2 className="w-5 h-5 animate-spin text-black" />
                ) : (
                  <Play className="w-5 h-5 fill-black ml-0.5" />
                )}
              </button>
            </div>

            {/* Title & Subtitle */}
            <h3 className="font-bold text-white text-[15px] sm:text-sm truncate group-hover:text-white">
              {title}
            </h3>
            <p className="text-[13px] sm:text-xs text-[#a7a7a7] line-clamp-2 mt-1 leading-relaxed">
              {subtitle}
            </p>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto px-4 md:px-8 py-4 md:py-6 space-y-6 select-none max-w-full overflow-x-hidden">
      {/* Grand Hero Banner Card */}
      <div className="relative w-full rounded-2xl overflow-hidden bg-[#060a08] border border-white/5 shadow-2xl min-h-[220px] sm:min-h-[240px] flex items-center">
        {/* Right Art: Emerald glow listener with headphones */}
        <div className="absolute right-0 top-0 bottom-0 w-3/5 sm:w-1/2 overflow-hidden pointer-events-none">
          <img
            src="./hero-art.png"
            alt="Let the music find you"
            className="w-full h-full object-cover object-right"
          />
          {/* Left-side smooth fade so artwork blends seamlessly into the card */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#060a08] via-[#060a08]/50 to-transparent" />
        </div>

        {/* Left Content */}
        <div className="relative z-10 px-6 sm:px-10 py-6 sm:py-8 max-w-lg">
          <p className="text-xs sm:text-sm font-semibold text-emerald-400 tracking-wide mb-1.5">
            {getGreeting()},
          </p>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-[1.08] tracking-tight">
            Let the <span className="text-[#1ed760]">music</span><br />
            <span className="text-[#1ed760]">find you</span>
          </h1>

          <p className="text-xs sm:text-sm font-medium text-white/70 mt-2 mb-4 tracking-wide">
            Play. Explore. Discover. OpenTrack.
          </p>

          <button
            onClick={() => {
              if (TRENDING_INDIA && TRENDING_INDIA.length > 0) {
                handleCardClick(TRENDING_INDIA[0]);
              }
            }}
            className="bg-[#1ed760] hover:bg-[#1db954] text-black font-extrabold text-xs sm:text-sm px-6 py-2.5 rounded-full flex items-center gap-2 shadow-[0_4px_20px_rgba(30,215,96,0.35)] transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-black text-black ml-0.5" />
            <span>Listen Now</span>
          </button>
        </div>
      </div>

      {/* Category Filter Pills Bar */}
      <div id="filter-pills-bar" className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 pb-1">
        {[
          { id: 'all', label: 'All Recommendations' },
          { id: 'india', label: '🇮🇳 Trending in India' },
          { id: 'world', label: '🌍 Global Hits' },
          { id: 'charts', label: '🏆 Top 50' },
          { id: 'focus', label: '🎧 Focus' },
          { id: 'chill', label: '💤 Chill' },
        ].map((pill) => {
          const isActive = activeFilter === pill.id;
          return (
            <button
              key={pill.id}
              onClick={() => setActiveFilter(pill.id)}
              className={`px-4 sm:px-5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-[#1ed760] text-black shadow-md'
                  : 'bg-[#16171a] text-white/90 hover:text-white hover:bg-white/10 border border-white/5'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
        <button
          onClick={() => {
            const container = document.getElementById('filter-pills-bar');
            if (container) container.scrollBy({ left: 160, behavior: 'smooth' });
          }}
          className="p-1.5 text-white/50 hover:text-white transition shrink-0 ml-1 cursor-pointer"
          title="Scroll more"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Live Charts Status & Refresh Bar */}
      <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#10b981]/15 via-white/5 to-transparent border border-[#10b981]/25">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10b981] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#10b981]"></span>
          </span>
          <span className="text-xs font-bold text-white tracking-wide truncate">
            Live Daily Charts Active
          </span>
          <span className="hidden sm:inline text-[11px] text-[#a7a7a7] truncate">
            • Updated daily with official Top 50, Top 100 & regional rankings
          </span>
        </div>
        <button
          onClick={() => fetchHomeCharts(true)}
          disabled={isRefreshingHome}
          className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition shrink-0 cursor-pointer ml-2"
          title="Refresh all trending charts from live official feeds"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#10b981] ${isRefreshingHome ? 'animate-spin' : ''}`} />
          <span>{isRefreshingHome ? 'Refreshing...' : 'Refresh Charts'}</span>
        </button>
      </div>

      {/* 6 Quick-Access Cards (Always handy on 'all' or when relevant) */}
      {(activeFilter === 'all' || activeFilter === 'india') && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2 sm:gap-3">
          {/* Liked Songs Quick Card */}
          <div
            onClick={() => setView('liked')}
            className="group flex items-center justify-between bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition relative"
          >
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-[#450af5] to-[#8e8ee5] flex items-center justify-center shrink-0 shadow-lg">
                <Heart className="w-6 h-6 sm:w-7 sm:h-7 text-white fill-white" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-bold text-white text-sm truncate block">Liked Songs</span>
                <span className="text-[11px] text-[#a7a7a7] block">{likedSongs.length} songs</span>
              </div>
            </div>
            {likedSongs.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  playTrack(likedSongs[0], likedSongs);
                }}
                className="mr-3 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl transition-all duration-200 hover:scale-105 active:scale-90 shrink-0 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-black ml-0.5" />
              </button>
            )}
          </div>

          {/* Downloaded Songs Quick Card */}
          <div
            onClick={() => setView('downloaded')}
            className="group flex items-center justify-between bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition relative"
          >
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-[#004d40] to-[#1db954] flex items-center justify-center shrink-0 shadow-lg">
                <ArrowDownToLine className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-bold text-white text-sm truncate block">Offline Downloads</span>
                <span className="text-[11px] text-[#a7a7a7] block">{downloadedTracks.length} saved tracks</span>
              </div>
            </div>
            {downloadedTracks.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  playTrack(downloadedTracks[0], downloadedTracks);
                }}
                className="mr-3 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl transition-all duration-200 hover:scale-105 active:scale-90 shrink-0 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-black ml-0.5" />
              </button>
            )}
          </div>

          {/* Playlists Quick Cards */}
          {playlists.slice(0, 4).map((pl) => (
            <div
              key={pl.id}
              onClick={() => {
                setView('playlist', pl.id);
              }}
              className="group flex items-center justify-between bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition relative"
            >
              <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                <img
                  src={pl.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100'}
                  alt={pl.name}
                  className="w-12 h-12 sm:w-16 sm:h-16 object-cover shrink-0 shadow-lg"
                />
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-white text-sm truncate block">{pl.name}</span>
                  <span className="text-[11px] text-[#a7a7a7] block">{pl.tracks?.length || 0} tracks</span>
                </div>
              </div>
              {pl.tracks && pl.tracks.length > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    playTrack(pl.tracks[0], pl.tracks);
                  }}
                  className="mr-3 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl transition-all duration-200 hover:scale-105 active:scale-90 shrink-0 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-black ml-0.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* SECTION 1: Trending in India */}
      {(activeFilter === 'all' || activeFilter === 'india') && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <span className="text-lg">🇮🇳</span>
                <span>Trending in India</span>
              </h2>
              <p className="text-xs text-[#a7a7a7]">
                The hottest tracks dominating streams and radio charts across India
              </p>
            </div>
            <button
              onClick={() => {
                setView('playlist', 'in_top_50');
              }}
              className="text-xs font-bold text-[#b3b3b3] hover:text-white transition flex items-center gap-1 uppercase tracking-wider shrink-0 whitespace-nowrap"
            >
              <span>View Top 50 Chart</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {renderCardGrid(TRENDING_INDIA)}
        </section>
      )}

      {/* SECTION 2: Trending Worldwide / In World */}
      {(activeFilter === 'all' || activeFilter === 'world') && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#1db954]" />
                <span>Trending in the World</span>
              </h2>
              <p className="text-xs text-[#a7a7a7]">
                Global mega hits, viral sensations and worldwide charts updated daily
              </p>
            </div>
            <button
              onClick={() => {
                setView('playlist', 'world_top_50');
              }}
              className="text-xs font-bold text-[#b3b3b3] hover:text-white transition flex items-center gap-1 uppercase tracking-wider shrink-0 whitespace-nowrap"
            >
              <span>View Global Top 50</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {renderCardGrid(TRENDING_WORLD)}
        </section>
      )}

      {/* SECTION 3: Top Charts (Top 50, Top 100) */}
      {(activeFilter === 'all' || activeFilter === 'charts') && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <span>Top Charts: Top 50 & Top 100</span>
              </h2>
              <p className="text-xs text-[#a7a7a7]">
                Definitive rankings, record-breakers, and all-time streaming champions
              </p>
            </div>
            <button
              onClick={() => {
                setView('playlist', 'chart_top_100');
              }}
              className="text-xs font-bold text-[#b3b3b3] hover:text-white transition flex items-center gap-1 uppercase tracking-wider shrink-0 whitespace-nowrap"
            >
              <span>View Top 100 Chart</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {renderCardGrid(TOP_CHARTS)}
        </section>
      )}

      {/* SECTION 4: Recommended Categories & Moods */}
      {(activeFilter === 'all' || activeFilter === 'moods' || activeFilter === 'focus' || activeFilter === 'chill') && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Headphones className="w-5 h-5 text-purple-400" />
                <span>
                  {activeFilter === 'focus'
                    ? 'Deep Focus & Productivity'
                    : activeFilter === 'chill'
                    ? 'Chill & Relaxing Soundscapes'
                    : 'Recommended Categories & Moods'}
                </span>
              </h2>
              <p className="text-xs text-[#a7a7a7]">
                Handpicked collections designed for your daily flow, focus, workouts, and chill
              </p>
            </div>
          </div>

          {renderCardGrid(
            activeFilter === 'focus'
              ? RECOMMENDED_MOODS.filter((m) => m.id === 'mood_focus' || m.id === 'mood_coffee')
              : activeFilter === 'chill'
              ? RECOMMENDED_MOODS.filter((m) => m.id === 'mood_drive' || m.id === 'mood_sleep' || m.id === 'mood_coffee')
              : RECOMMENDED_MOODS
          )}
        </section>
      )}

      {/* Downloaded Offline Row (if any tracks are downloaded) */}
      {downloadedTracks.length > 0 && activeFilter === 'all' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white hover:underline cursor-pointer flex items-center gap-2">
                <ArrowDownToLine className="w-5 h-5 text-[#1db954]" />
                <span>Downloaded Offline on Mac</span>
              </h2>
              <p className="text-xs text-[#a7a7a7]">Ready to play instantly with zero internet</p>
            </div>
            <button
              onClick={() => setView('downloaded')}
              className="text-xs font-bold text-[#b3b3b3] hover:text-white transition uppercase tracking-wider"
            >
              Show all ({downloadedTracks.length})
            </button>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 sm:gap-4">
            {downloadedTracks.slice(0, 6).map((t) => (
              <div
                key={t.id}
                onClick={() => playTrack(t, downloadedTracks)}
                className="group bg-[#181818] hover:bg-[#282828] p-3 rounded-lg cursor-pointer transition relative flex flex-col hover:shadow-xl"
              >
                <div className="relative mb-3 aspect-square rounded-md overflow-hidden shadow-lg bg-[#222]">
                  <img
                    src={t.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200'}
                    alt={t.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-black/80 backdrop-blur rounded text-[9px] font-bold text-[#1db954] border border-[#1db954]/40">
                    OFFLINE
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      playTrack(t, downloadedTracks);
                    }}
                    className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition-all duration-200 transform translate-y-2 group-hover:translate-y-0 hover:scale-105"
                  >
                    <Play className="w-5 h-5 fill-black ml-0.5" />
                  </button>
                </div>
                <h3 className="font-semibold text-white text-sm truncate">{t.title}</h3>
                <p className="text-xs text-[#a7a7a7] truncate mt-1">{t.artist}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Curated Playlists section */}
      {playlists.length > 0 && activeFilter === 'all' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white hover:underline cursor-pointer flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#1db954]" />
                <span>Featured Playlists</span>
              </h2>
              <p className="text-xs text-[#a7a7a7]">Handpicked songs and albums for your day</p>
            </div>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 sm:gap-4">
            {playlists.map((pl) => (
              <div
                key={pl.id}
                onClick={() => {
                  setView('playlist', pl.id);
                }}
                className="group bg-[#181818] hover:bg-[#282828] p-3 rounded-lg cursor-pointer transition relative flex flex-col hover:shadow-xl"
              >
                <div className="relative mb-3 aspect-square rounded-md overflow-hidden shadow-lg bg-[#222]">
                  <img
                    src={pl.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300'}
                    alt={pl.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (pl.tracks && pl.tracks.length > 0) {
                        playTrack(pl.tracks[0], pl.tracks);
                      }
                    }}
                    className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition-all duration-200 transform translate-y-2 group-hover:translate-y-0 hover:scale-105"
                  >
                    <Play className="w-5 h-5 fill-black ml-0.5" />
                  </button>
                </div>
                <h3 className="font-semibold text-white text-sm truncate">{pl.name}</h3>
                <p className="text-xs text-[#a7a7a7] line-clamp-2 mt-1">
                  {pl.description || `Playlist • ${(pl.tracks || []).length} songs`}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
