type Env = Record<string, string | undefined>;
export declare const PRODUCTION_API_BASE: string;
export declare const UPLOADS_PATH: string;
export declare function uploadOrigins(env?: Env): string[];
export declare function uploadRemotePatterns(env?: Env): { protocol: string; hostname: string; port: string; pathname: string }[];
export declare function isOptimizable(src: string | null | undefined, env?: Env): boolean;
