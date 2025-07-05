"use client";

import {
  Bell,
  ChevronDown,
  Expand,
  Minimize,
  LogOut,
  Users,
  UserPen,
} from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";

export default function TopBar() {
  const { data: session } = useSession();
  const router = useRouter();
  const user = session?.user;

  const [currentTime, setCurrentTime] = useState(new Date());
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    const handleFsChange = () =>
      setIsFullscreen(
        !!(
          document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.mozFullScreenElement ||
          document.msFullscreenElement
        )
      );

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    document.addEventListener("mozfullscreenchange", handleFsChange);
    document.addEventListener("MSFullscreenChange", handleFsChange);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
      document.removeEventListener("mozfullscreenchange", handleFsChange);
      document.removeEventListener("MSFullscreenChange", handleFsChange);
    };
  }, []);

  const toggleFullscreen = () => {
    const elem = document.documentElement;

    if (
      !(
        elem.requestFullscreen ||
        elem.webkitRequestFullscreen ||
        elem.mozRequestFullScreen ||
        elem.msRequestFullscreen
      )
    ) {
      alert("Your browser does not support fullscreen mode.");
      return;
    }

    const isInFs =
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement;

    if (!isInFs) {
      if (elem.requestFullscreen) elem.requestFullscreen();
      else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();
      else if (elem.mozRequestFullScreen) elem.mozRequestFullScreen();
      else if (elem.msRequestFullscreen) elem.msRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      else if (document.mozCancelFullScreen) document.mozCancelFullScreen();
      else if (document.msExitFullscreen) document.msExitFullscreen();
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

  const initials = (name) => {
    if (!name) return "U";
    const [first, last] = name.split(" ");
    return `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase();
  };

  if (!user) return null;

  return (
    <header className="px-8 py-4 flex items-center justify-between z-20">
      <div className="flex items-center gap-5">
        <button
          onClick={toggleFullscreen}
          className="p-3 bg-white rounded-full shadow-lg cursor-pointer lg:hidden hover:shadow-lg transition-all text-primary focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {isFullscreen ? (
            <Minimize className="w-5 h-5" />
          ) : (
            <Expand className="w-5 h-5" />
          )}
        </button>

        <div className="flex items-center gap-3">
          {user.logo && (
            <img
              src={user.logo}
              alt="Business Logo"
              className="w-10 h-10 rounded-full object-cover border-2 border-neutral-400"
            />
          )}
          <div className="text-gray-800 leading-tight">
            <p className="font-semibold text-xl">
              {user.businessName || "Business"}
            </p>
            <p className="text-sm text-gray-500">
              {date} • {time}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button className="relative p-3 bg-white rounded-full shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-primary/50">
          <Bell className="w-5 h-5 text-gray-700" />
          <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full animate-pulse"></span>
        </button>

        {/* Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2 bg-white rounded-full pl-2 pr-4 py-2 shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
          >
            {user.image ? (
              <img
                src={user.image}
                alt="User Avatar"
                className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-sm"
              />
            ) : (
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-primary font-bold text-base border-2 border-primary shadow-sm">
                {initials(user.name)}
              </div>
            )}
            <div className="text-sm leading-tight text-left hidden sm:block">
              <p className="font-medium text-gray-800 line-clamp-1 max-w-[120px]">
                {user.name || "User"}
              </p>
              <p className="text-xs text-gray-500 capitalize">
                {user.role || "Employee"}
              </p>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${
                isDropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isDropdownOpen && (
            <div className="absolute top-full right-0 mt-2 w-60 bg-white rounded-lg shadow-xl py-2 animate-fade-in z-30">
              <div className="flex items-center gap-3 px-4 py-2 border-b border-gray-100 mb-1">
                {user.image ? (
                  <img
                    src={user.image}
                    alt="User Avatar"
                    className="w-10 h-10 rounded-full object-cover border-2 border-white shadow"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold text-lg border-2 border-primary-200 shadow">
                    {initials(user.name)}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-gray-800 truncate">
                    {user.name || "User"}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {user.email || "No Email"}
                  </p>
                </div>
              </div>
              <button className="flex items-center w-full px-4 py-2 text-gray-700 hover:bg-gray-100 transition rounded-md text-sm">
                <UserPen className="w-4 h-4 mr-2" /> Profile
              </button>
              <button
                className="flex items-center w-full px-4 py-2 text-gray-700 hover:bg-gray-100 transition rounded-md text-sm"
                onClick={() => {
                  signOut({ redirect: false }).then(() => router.push("/login"));
                  setIsDropdownOpen(false);
                }}
              >
                <Users className="w-4 h-4 mr-2" /> Switch Account
              </button>
              <button
                className="flex items-center w-full px-4 py-2 text-red-600 hover:bg-red-50 hover:text-red-700 transition rounded-md text-sm border-t border-gray-100 mt-1 pt-2"
                onClick={() => {
                  signOut({ redirect: false }).then(() => router.push("/login"));
                  setIsDropdownOpen(false);
                }}
              >
                <LogOut className="w-4 h-4 mr-2" /> Log Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
