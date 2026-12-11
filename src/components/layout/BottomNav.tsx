import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Wallet, Users2, Menu, Plus } from 'lucide-react';
import { cn } from '../../utils/cn';

interface BottomNavProps {
  onOpenMore: () => void;
  onOpenQuickAdd?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ onOpenMore, onOpenQuickAdd }) => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-card/95 backdrop-blur-md border-t border-line px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] flex items-center justify-around shadow-card select-none">
      {/* 1. Home */}
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          cn(
            'flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-btn text-xs font-semibold transition-colors relative',
            isActive ? 'text-pine-text font-bold' : 'text-muted hover:text-ink'
          )
        }
      >
        {({ isActive }) => (
          <>
            <Home className="w-5 h-5 mb-0.5" strokeWidth={isActive ? 2.3 : 1.8} />
            <span>Home</span>
          </>
        )}
      </NavLink>

      {/* 2. Money (Entries + Accounts) */}
      <NavLink
        to="/transactions"
        className={({ isActive }) =>
          cn(
            'flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-btn text-xs font-semibold transition-colors relative',
            isActive ? 'text-pine-text font-bold' : 'text-muted hover:text-ink'
          )
        }
      >
        {({ isActive }) => (
          <>
            <Wallet className="w-5 h-5 mb-0.5" strokeWidth={isActive ? 2.3 : 1.8} />
            <span>Money</span>
          </>
        )}
      </NavLink>

      {/* 3. Centered 56px Raised FAB */}
      {onOpenQuickAdd && (
        <button
          onClick={onOpenQuickAdd}
          className="flex items-center justify-center w-14 h-14 -mt-5 rounded-[18px] bg-pine hover:bg-pine-strong text-white font-bold shadow-hero border-2 border-card active:scale-95 transition-all duration-150 cursor-pointer"
          aria-label="Add Entry"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      )}

      {/* 4. People (Udhar) */}
      <NavLink
        to="/people"
        className={({ isActive }) =>
          cn(
            'flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-btn text-xs font-semibold transition-colors relative',
            isActive ? 'text-pine-text font-bold' : 'text-muted hover:text-ink'
          )
        }
      >
        {({ isActive }) => (
          <>
            <Users2 className="w-5 h-5 mb-0.5" strokeWidth={isActive ? 2.3 : 1.8} />
            <span>People</span>
          </>
        )}
      </NavLink>

      {/* 5. More */}
      <button
        onClick={onOpenMore}
        className="flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-btn text-xs font-semibold text-muted hover:text-ink transition-colors cursor-pointer"
        aria-label="Open Navigation Menu"
      >
        <Menu className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
        <span>More</span>
      </button>
    </nav>
  );
};
