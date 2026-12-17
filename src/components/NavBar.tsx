import React, { useState, useEffect } from 'react';

interface NavItem {
    href: string;
    label: string;
}

const NavBar: React.FC = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [currentPath, setCurrentPath] = useState('');

    useEffect(() => {
        setCurrentPath(window.location.pathname);
    }, []);

    const toggleMenu = () => {
        setIsMenuOpen(!isMenuOpen);
        document.body.style.overflow = !isMenuOpen ? 'hidden' : '';
    };

    const closeMenu = () => {
        setIsMenuOpen(false);
        document.body.style.overflow = '';
    };

    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isMenuOpen) {
                closeMenu();
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('keydown', handleEscape);
            document.body.style.overflow = '';
        };
    }, [isMenuOpen]);

    const navItems: NavItem[] = [
        { href: '/gallery', label: 'Gallery' },
        { href: '/expose-film', label: 'Expose Film' },
        { href: '/about', label: 'About' },
        { href: '/contact', label: 'Contact' },
        // { href: '/recipes', label: 'Recipes' },
    ];

    return (
        <>
            <header className="fixed top-0 left-0 w-full z-50 bg-ink/80 backdrop-blur-md border-b border-line">
                <div className="max-w-7xl mx-auto px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <a
                            href="/"
                            className="text-paper text-lg font-light tracking-[0.15em] uppercase hover:opacity-60 transition-opacity duration-300"
                        >
                            Andres Ravelo
                        </a>

                        <nav className="hidden md:flex items-center gap-10">
                            {navItems.map((item) => {
                                const isActive = currentPath === item.href;
                                return (
                                    <a
                                        key={item.href}
                                        href={item.href}
                                        className={`relative text-sm tracking-[0.12em] uppercase font-light transition-colors duration-200 ${
                                            isActive
                                                ? 'text-paper'
                                                : 'text-muted hover:text-paper'
                                        }`}
                                    >
                                        {item.label}
                                        {isActive && (
                                            <span className="absolute -bottom-1 left-0 right-0 h-[1px] bg-paper" />
                                        )}
                                    </a>
                                );
                            })}
                        </nav>

                        <a
                            href="https://www.instagram.com/serdnaolevar/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden md:inline-flex text-muted hover:text-paper transition-colors p-2"
                            aria-label="Instagram"
                        >
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                            </svg>
                        </a>

                        <button
                            onClick={toggleMenu}
                            className="md:hidden text-paper hover:text-muted transition-colors focus:outline-none p-2"
                            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
                        >
                            <div className="w-5 h-4 relative flex flex-col justify-between">
                                <span className={`block h-[1.5px] bg-current transform transition-all duration-300 ${
                                    isMenuOpen ? 'rotate-45 translate-y-[6.5px]' : ''
                                }`} />
                                <span className={`block h-[1.5px] bg-current transition-all duration-300 ${
                                    isMenuOpen ? 'opacity-0' : ''
                                }`} />
                                <span className={`block h-[1.5px] bg-current transform transition-all duration-300 ${
                                    isMenuOpen ? '-rotate-45 -translate-y-[6.5px]' : ''
                                }`} />
                            </div>
                        </button>
                    </div>
                </div>
            </header>

            {isMenuOpen && (
                <div
                    className="fixed inset-0 bg-ink/70 backdrop-blur-sm z-40 md:hidden"
                    onClick={closeMenu}
                />
            )}

            <div className={`fixed top-16 left-0 right-0 bg-ink-2/95 z-40 md:hidden transform transition-all duration-300 ${
                isMenuOpen
                    ? 'translate-y-0 opacity-100'
                    : '-translate-y-full opacity-0 pointer-events-none'
            }`}>
                <nav className="px-8 py-12 space-y-8">
                    {navItems.map((item) => {
                        const isActive = currentPath === item.href;
                        return (
                            <a
                                key={item.href}
                                href={item.href}
                                onClick={closeMenu}
                                className={`block text-xl tracking-[0.15em] uppercase font-light transition-colors duration-200 ${
                                    isActive
                                        ? 'text-paper'
                                        : 'text-muted hover:text-paper'
                                }`}
                            >
                                {item.label}
                            </a>
                        );
                    })}
                </nav>

                <div className="border-t border-line px-8 py-6">
                    <p className="text-faint text-xs tracking-wider uppercase">
                        &copy; 2026 Andres Ravelo
                    </p>
                </div>
            </div>

            <div className="h-16" />
        </>
    );
};

export default NavBar;
