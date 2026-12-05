/**
 * Re-use the source maps that ship with @demo/common's dist files.
 * Matches both the symlinked folder (common/dist) and an installed copy
 * (node_modules/@demo/common/dist).
 */
export const commonSourceMapExtract = {
  include: [
    /[\\/]common[\\/]dist[\\/]/,
    /[\\/]node_modules[\\/]@demo[\\/]common[\\/]dist[\\/]/,
  ],
};
