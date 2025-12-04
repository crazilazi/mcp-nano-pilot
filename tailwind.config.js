module.exports = {
    content: ["./src/**/*.{js,jsx,ts,tsx}"],
    theme: {
        extend: {
            colors: {
                'brand-dark': '#05060a',
                'brand-ink': '#0b1220',
                'nano-cyan': '#00f5d4',
                'nano-indigo': '#7c3aed',
                'pilot-pink': '#ff3c79',
                'neon-glow': '#7ef0d7'
            },
            boxShadow: {
                'neon-lg': '0 10px 30px rgba(124,58,237,0.18), 0 2px 6px rgba(0,245,212,0.06)'
            }
        }
    },
    plugins: [],
};
