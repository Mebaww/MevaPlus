"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  Bell,
  ChevronDown,
  Expand,
  Minimize,
  LogOut,
  Settings,
  Users,
  UserCircle,
  UserPen,
  CloudCheck,
  CloudOff,
} from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ModeToggle } from "../mode-toggle";
import { Button } from "../ui/button";

const TopBar = () => {
  const { data: session } = useSession();
  const user = session?.user;
  const router = useRouter();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setIsProfileDropdownOpen(false);
      }
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);
const [isOnline, setIsOnline] = useState(true);

  // Detect online/offline
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    setIsOnline(navigator.onLine);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);
  const toggleFullscreen = () => {
    const elem = document.documentElement;

    const isFullscreenSupported =
      elem.requestFullscreen || elem.webkitRequestFullscreen;

    if (!isFullscreenSupported) {
      alert("Fullscreen is not supported on this device/browser.");
      return;
    }

    const isInFullscreen =
      document.fullscreenElement || document.webkitFullscreenElement;

    if (!isInFullscreen) {
      if (elem.requestFullscreen) {
        elem.requestFullscreen();
      } else if (elem.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  };
  const time = currentTime.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const date = currentTime.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const getUserInitials = (name) => {
    if (!name) return "N/A";
    const parts = name.split(" ").filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    if (parts.length > 1)
      return (
        parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
      ).toUpperCase();
    return "N/A";
  };

  if (!user) return null;

  return (
    <header className="px-2 py-4 flex items-center justify-between z-20 dark:bg-background">
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-3">
          {user.logo && (
            <div className="relative w-10 h-10 rounded-full overflow-hidden">
              <Image
                src={user.logo}
                alt="Business Logo"
                fill
                className="object-cover"
              />
            </div>
          )}
          <div className="text-card-foreground leading-tight">
            <p className="font-semibold text-xl">
              {user.businessName || "Business"}
            </p>
            <p className="text-sm text-muted-foreground">
              {date} • {time}
            </p>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1">
      {isOnline ? (
        <CloudCheck className="w-4 h-4 text-green-500" title="Online" />
      ) : (
        <CloudOff className="w-4 h-4 text-red-500 animate-pulse" title="Offline" />
      )}
      <span className="text-sm font-medium text-muted-foreground">
        {isOnline ? "Online" : "Offline"}
      </span>
    </div>
        <ModeToggle />
        {/* Profile Dropdown (unchanged) */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
            className="flex items-center gap-2 bg-card rounded-full pl-2 pr-4 py-2 shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
          >
            {user.image ? (
              <div className="relative w-9 h-9 rounded-full overflow-hidden border shadow-sm">
                <Image
                  src={user.image}
                  alt="User Avatar"
                  fill
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full  flex items-center justify-center text-popover-foreground font-bold text-base border-2 border-primary shadow-sm">
                {getUserInitials(user.name)}
              </div>
            )}
            <div className="text-sm leading-tight text-left hidden sm:block">
              <p className="font-medium text-foreground line-clamp-1 max-w-[120px]">
                {user.name || "User"}
              </p>
              <p className="text-xs text-muted-foreground capitalize">
                {user.role || "Employee"}
              </p>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${isProfileDropdownOpen ? "rotate-180" : ""}`}
            />
          </button>

          {/* Dropdown content unchanged */}
          {isProfileDropdownOpen && (
            <div className="absolute top-full right-0 mt-2 w-60 bg-background rounded-lg shadow-xl py-2 animate-fade-in z-30">
              <div className="flex items-center gap-3 px-4 py-2 border-b border-gray-100 mb-1">
                {user.image ? (
                  <Image
                    src={user.image}
                    alt="User Avatar"
                    width={40}
                    height={40}
                    className="rounded-full object-cover border-2 border-white shadow"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-card flex items-center justify-center text-popover-foreground font-bold text-lg border-2 border-primary shadow">
                    {getUserInitials(user.name)}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-foreground truncate">
                    {user.name || "User"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {user.email || "No Email"}
                  </p>
                </div>
              </div>
              <button className="flex items-center w-full px-4 py-2 text-foreground hover:text-popover-foreground hover:cursor-pointer hover:underline transition rounded-md text-sm">
                <UserPen className="w-4 h-4 mr-2" /> Profile
              </button>
              <button
                className="flex items-center w-full px-4 py-2 text-foreground hover:text-popover-foreground hover:cursor-pointer hover:underline transition rounded-md text-sm"
                onClick={() => {
                  signOut({ redirect: false }).then(() =>
                    router.push("/login")
                  );
                  setIsProfileDropdownOpen(false);
                }}
              >
                <Users className="w-4 h-4 mr-2" /> Switch Account
              </button>
              <button
                className="flex items-center cursor-pointer w-full px-4 py-2 text-red-400 hover:text-red-700 transition rounded-md text-sm  mt-1 pt-2"
                onClick={() => {
                  signOut({ redirect: false }).then(() =>
                    router.push("/login")
                  );
                  setIsProfileDropdownOpen(false);
                }}
              >
                <LogOut className="w-4 h-4 mr-2" /> Log Out
              </button>
              <button
                onClick={toggleFullscreen}
                className="px-3.5  py-2 rounded-full w-full cursor-pointer lg:hidden hover:shadow-lg transition-all text-muted-foreground "
              >
                {isFullscreen ? (
                  <div className="flex items-center gap-1 flex-wrap">
                    <Minimize className="w-3 h-3 mr-1 " />
                    <span className="text-card-foreground">
                      Exit Full Screen
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <Expand className="w-4 h-4 mr-1" />
                    <span className="text-card-foreground">Full Screen</span>
                  </div>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default TopBar;
