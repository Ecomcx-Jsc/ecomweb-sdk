// Sinh từ docs/api/openapi-public.json bằng node scripts/gen-api-types.mjs. Không sửa tay.
export interface paths {
    "/api/auth/2fa": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TwoFactorStatus"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/2fa/disable": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["PasswordRequest"];
                };
            };
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/2fa/enable": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["CodeRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TwoFactorRecovery"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/2fa/setup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TwoFactorSetup"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/2fa/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["TwoFactorVerifyRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminSessionResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/forgot-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["ForgotRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthMessage"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["LoginRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminSessionResult"] | {
                            challenge: null | string;
                            twoFactorRequired: boolean;
                        };
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/login-extensions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LoginExtension"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MeDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LoginOptions"] | {
                            hidden: boolean;
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/prefs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["JsonObject"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/prefs/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    key: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": null | components["schemas"]["JsonNode"];
                };
            };
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: {
                    restore?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminSessionResult"];
                    };
                };
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["StatusTitleResult"];
                    };
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["StatusTitleResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["RegisterInput"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthMessage"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/reset-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["ResetRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AuthMessage"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SessionDto"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/sessions/revoke-others": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RevokedSessions"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/sessions/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/ticket": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["TicketRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminTicketResult"];
                    };
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["StatusTitleResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/tokens": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiTokenDto"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["ApiTokenInput"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ApiTokenCreated"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/tokens/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/toolbar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    path?: string;
                    object?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminBarDto"];
                    };
                };
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/archives": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    locale?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ArchiveRow"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/authors": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    Locale?: string;
                    Search?: string;
                    Include?: string;
                    Exclude?: string;
                    MetaKey?: string;
                    MetaValue?: string;
                    OrderBy?: string;
                    Order?: string;
                    Page?: number;
                    PerPage?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PublicPageOfAuthorDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/cache-vary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CacheVaryResult"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/comments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["NewCommentInput"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CommentDto"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/comments/{postId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    page?: number;
                    perPage?: number;
                    order?: string;
                };
                header?: never;
                path: {
                    postId: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CommentPage"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/csp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["CspPublic"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/csp-report": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Payload Too Large */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/editor-render-stash": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    token: string;
                    key: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["JsonNode"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/editor-render-token": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    token: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/forms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["FormSubmitInput"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["FormSubmissionResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/languages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LanguagesResult"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/maintenance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MaintenancePublic"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/maintenance/bypass": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    key?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BypassResult"];
                    };
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BypassResult"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/media": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    Search?: string;
                    Mime?: string;
                    Folder?: number;
                    Include?: string;
                    Exclude?: string;
                    OrderBy?: string;
                    Order?: string;
                    Page?: number;
                    PerPage?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PublicPageOfMediaDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/menus/id/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MenuDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/menus/{location}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    locale?: string;
                };
                header?: never;
                path: {
                    location: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MenuDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/not-found": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["NotFoundInput"];
                };
            };
            responses: {
                /** @description No Content */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Bad Request */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/patterns/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PatternDocument"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/posts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    Type?: string;
                    Types?: string;
                    Locale?: string;
                    Taxonomy?: string;
                    Term?: string;
                    TaxQuery?: string;
                    MetaQuery?: string;
                    AuthorId?: number;
                    Search?: string;
                    Include?: string;
                    Exclude?: string;
                    ParentId?: number;
                    ParentIn?: string;
                    ParentNotIn?: string;
                    Offset?: number;
                    NoTotal?: boolean;
                    Fields?: string;
                    Sticky?: boolean;
                    StickyFirst?: boolean;
                    Content?: boolean;
                    Page?: number;
                    PerPage?: number;
                    OrderBy?: string;
                    Order?: string;
                    After?: string;
                    Before?: string;
                    Year?: number;
                    Month?: number;
                    OrderByMeta?: string;
                    Context?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PublicPageOfPostDto"] | {
                            items: number[];
                            /** Format: int32 */
                            page: number;
                            /** Format: int32 */
                            total: number;
                            /** Format: int32 */
                            totalPages: number;
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/posts/facets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    Type?: string;
                    Types?: string;
                    Locale?: string;
                    Taxonomy?: string;
                    Term?: string;
                    TaxQuery?: string;
                    MetaQuery?: string;
                    AuthorId?: number;
                    Search?: string;
                    Include?: string;
                    Exclude?: string;
                    ParentId?: number;
                    ParentIn?: string;
                    ParentNotIn?: string;
                    Offset?: number;
                    NoTotal?: boolean;
                    Fields?: string;
                    Sticky?: boolean;
                    StickyFirst?: boolean;
                    Content?: boolean;
                    Page?: number;
                    PerPage?: number;
                    OrderBy?: string;
                    Order?: string;
                    After?: string;
                    Before?: string;
                    Year?: number;
                    Month?: number;
                    OrderByMeta?: string;
                    Context?: string;
                    facets?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["FacetResult"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/posts/id/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PostDto"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/posts/{id}/unlock": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: number;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["UnlockRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UnlockResult"];
                    };
                };
                /** @description Forbidden */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["StatusTitleResult"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/posts/{type}/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    locale?: string;
                };
                header?: never;
                path: {
                    type: string;
                    slug: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PostDto"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    token: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ResolveResult"];
                    };
                };
                /** @description Unauthorized */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TitleResult"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    path?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ResolveResult"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/site": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    locale?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SiteDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/site-transfer/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TransferStatus"];
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/site-transfer/{id}/download": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/octet-stream": string;
                    };
                };
                /** @description Partial Content */
                206: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/octet-stream": string;
                    };
                };
                /** @description Not Found */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/sitemap": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SitemapEntryDto"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/templates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    draft?: string;
                    locale?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PublicTemplates"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/terms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    Taxonomy?: string;
                    Locale?: string;
                    Search?: string;
                    Parent?: number;
                    Include?: string;
                    Exclude?: string;
                    HideEmpty?: boolean;
                    MetaKey?: string;
                    MetaValue?: string;
                    OrderBy?: string;
                    Order?: string;
                    Page?: number;
                    PerPage?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PublicPageOfTermDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/terms/{taxonomy}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    hideEmpty?: boolean;
                    locale?: string;
                };
                header?: never;
                path: {
                    taxonomy: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TermDto"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/widgets/{area}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    locale?: string;
                };
                header?: never;
                path: {
                    area: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["WidgetDto"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AdminBarDto: {
            adminUrl: string;
            items: components["schemas"]["AdminBarItem"][];
            user: components["schemas"]["AdminBarUser"];
        };
        /** @description Một mục trên thanh công cụ của website (filter "admin_bar.items"). */
        AdminBarItem: {
            /** @description Bắt đầu bằng "/" = trang trong admin (vd "/plugins/my-plugin"); URL đầy đủ = mở nguyên; null = chỉ là nhãn/nhóm. */
            href: null | string;
            id: string;
            /** @description Id mục cha → hiện trong menu thả xuống của mục đó. */
            parent: null | string;
            /**
             * @description "start" (bên trái) hoặc "end" (bên phải, cạnh tài khoản).
             * @default start
             */
            side: string;
            /** @description Chữ hiển thị — dùng `Text.T("slug:khoá")` để dịch theo ngôn ngữ của người xem. */
            title: string;
        };
        AdminBarUser: {
            avatarUrl: null | string;
            displayName: string;
            /** Format: int64 */
            id: number;
        };
        AdminSessionResult: {
            accessToken: string;
            /** Format: date-time */
            expiresAt: string;
            user: components["schemas"]["MeDto"];
        };
        AdminTicketResult: {
            accessToken: string;
            /** Format: date-time */
            expiresAt: string;
            returnTo: null | string;
            user: components["schemas"]["MeDto"];
        };
        AlternateLink: {
            link: string;
            locale: string;
        };
        ApiTokenCreated: {
            secret: string;
            token: components["schemas"]["ApiTokenDto"];
        };
        ApiTokenDto: {
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            expiresAt: null | string;
            /** Format: int64 */
            id: number;
            /** Format: date-time */
            lastUsedAt: null | string;
            lastUsedIp: null | string;
            name: string;
            prefix: string;
        };
        ApiTokenInput: {
            /** Format: int32 */
            expiresInDays?: null | number | string;
            name?: null | string;
        };
        ArchiveRow: {
            /** Format: int32 */
            count: number;
            link: string;
            /** Format: int32 */
            month: number;
            /** Format: int32 */
            year: number;
        };
        AuthMessage: {
            message: string;
        };
        /** @description Tác giả công khai: ảnh đại diện (ảnh vuông nhỏ) và tiểu sử. */
        AuthorDto: {
            avatarUrl: null | string;
            bio: null | string;
            /** @description Dữ liệu plugin thêm qua filter api.author.response. */
            extra: components["schemas"]["JsonObject"];
            /** Format: int64 */
            id: number;
            /** @description Meta công khai của thành viên (khoá khai báo `ctx.UserMeta` với Public = true). */
            meta: components["schemas"]["JsonObject"];
            name: string;
            /**
             * Format: int32
             * @description Số bài đã đăng (chỉ có trong danh sách `/api/public/authors`).
             */
            postCount: null | number;
            slug: string;
        };
        BypassResult: {
            ok: boolean;
        };
        CacheVaryResult: {
            dimensions: string[];
        };
        CodeRequest: {
            code: string;
        };
        CommentDto: {
            authorEmail: null;
            authorName: string;
            authorUrl: null | string;
            avatarUrl: null | string;
            content: string;
            /** Format: date-time */
            createdAt: string;
            extra: null | components["schemas"]["JsonObject"];
            /** Format: int64 */
            id: number;
            meta: null;
            /** Format: int64 */
            parentId: null | number;
            /** Format: int64 */
            postId: number;
            postLink: null;
            postTitle: null;
            replies: components["schemas"]["CommentDto"][];
            status: string;
        };
        CommentPage: {
            /** Format: int32 */
            count: number;
            items: components["schemas"]["CommentDto"][];
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            total: number;
            /** Format: int32 */
            totalPages: number;
        };
        CspPublic: {
            mode: string;
            policy: string;
            reportPath: string;
        };
        FacetResult: {
            facets: {
                [key: string]: components["schemas"]["FacetValue"][];
            };
            /** Format: int32 */
            total: number;
        };
        FacetValue: {
            /** Format: int32 */
            count: number;
            name: null | string;
            /** Format: int64 */
            parentId: null | number;
            /** Format: int64 */
            termId: null | number;
            value: string;
        };
        ForgotRequest: {
            extra?: null | {
                [key: string]: string;
            };
            login: null | string;
        };
        FormSubmissionResult: {
            message: string;
            redirect?: string;
        };
        FormSubmitInput: {
            extra?: {
                [key: string]: unknown;
            };
            fields: null | components["schemas"]["JsonObject"];
            formId: null | string;
            hp: null | string;
            /** Format: int64 */
            ms: null | number | string;
            page: null | string;
            source: null | string;
        };
        JsonNode: unknown;
        JsonObject: {
            [key: string]: unknown;
        };
        LanguageDto: {
            code: string;
            flag: null | string;
            isDefault: boolean;
            name: string;
        };
        LanguagesResult: {
            defaultLocale: string;
            languages: components["schemas"]["LanguageDto"][];
        };
        LoginBranding: {
            background: string;
            brandColor: string;
            headline: string;
            layout: string;
            logo: string;
            message: string;
            siteTitle: string;
        };
        LoginExtension: {
            slug: string;
            url: string;
        };
        LoginOptions: {
            branding: components["schemas"]["LoginBranding"];
            canRegister: boolean;
            customPath: boolean;
            hidden: boolean;
            providers: components["schemas"]["SignInProviderInfo"][];
        };
        LoginRequest: {
            extra?: null | {
                [key: string]: string;
            };
            login: string;
            password: string;
            /** @default true */
            remember?: boolean;
        };
        MaintenancePublic: {
            enabled: boolean;
            language: string;
            message: string;
            timezone: string;
            title: string;
            /** Format: date-time */
            until: null | string;
        };
        MeDto: {
            bio: null | string;
            capabilities: string[];
            displayName: string;
            email: string;
            /** Format: int64 */
            id: number;
            roles: string[];
            userName: string;
        };
        MediaDto: {
            alt: string;
            caption: string;
            /** Format: date-time */
            createdAt: string;
            /**
             * Format: double
             * @description Video: thời lượng (giây).
             */
            duration: null | number;
            /** @description Ảnh đã được chỉnh (có thể khôi phục bản gốc). */
            edited: boolean;
            fileName: string;
            /**
             * Format: double
             * @description Điểm lấy nét 0–1 (dùng cho CSS object-position).
             */
            focalX: null | number;
            /** Format: double */
            focalY: null | number;
            /** Format: int64 */
            folderId: null | number;
            /** Format: int32 */
            height: null | number;
            /** Format: int64 */
            id: number;
            mimeType: string;
            /**
             * Format: int64
             * @description Video: dung lượng file tải lên (byte) trước khi xử lý.
             */
            originalSize: null | number;
            /** @description Video: ảnh poster (WebP) — tự tạo hoặc người dùng chọn (CMS ≥ 1.37). */
            posterUrl: null | string;
            /** @description Ẩn khỏi `/api/public/media` (CMS ≥ 1.52.0). */
            private: boolean;
            /** @description Video đang được xử lý nền: "pending" | "processing" | "failed"; null = xong hoặc không cần xử lý. */
            processing: null | string;
            /** @description Lỗi của lần xử lý cuối (khi Processing = "failed"). */
            processingError: null | string;
            /** Format: int64 */
            size: number;
            /** @description Cỡ ảnh đã tạo (thumbnail, medium, large…), mỗi cỡ kèm bản WebP. */
            sizes: {
                [key: string]: components["schemas"]["MediaSizeDto"];
            };
            title: string;
            /**
             * Format: date-time
             * @description Đang trong thùng rác từ lúc này (chỉ có ở API quản trị; website không liệt kê media trong thùng rác).
             */
            trashedAt: null | string;
            /** Format: int64 */
            uploadedBy: null | number;
            url: string;
            /** @description Video: kết quả xử lý — "compressed" | "converted" | "resized" | "remuxed" | "kept" | "unchanged"; null = chưa xử lý (CMS ≥ 1.37). */
            videoAction: null | string;
            /** @description Bản WebP của ảnh gốc. */
            webpUrl: null | string;
            /** Format: int32 */
            width: null | number;
        };
        MediaSizeDto: {
            /** Format: int32 */
            height: number;
            url: string;
            webpUrl: null | string;
            /** Format: int32 */
            width: number;
        };
        MenuDto: {
            /** Format: int64 */
            id: number;
            items: components["schemas"]["MenuItemDto"][];
            locale: string;
            locations: string[];
            name: string;
            slug: string;
        };
        MenuItemDto: {
            children: components["schemas"]["MenuItemDto"][];
            cssClass: null | string;
            /** Format: int64 */
            id: number;
            kind: string;
            /** @description Meta của plugin (CMS ≥ 1.35.0), vd icon, mega menu — không gồm khoá "_…". */
            meta: components["schemas"]["JsonObject"];
            /** Format: int64 */
            objectId: null | number;
            /** Format: int32 */
            order: number;
            /** Format: int64 */
            parentId: null | number;
            target: null | string;
            title: string;
            url: string;
        };
        NewCommentInput: {
            authorEmail?: string;
            authorName?: string;
            authorUrl?: null | string;
            content?: string;
            extra?: null | {
                [key: string]: string;
            };
            /** Format: int64 */
            parentId?: null | number | string;
            /** Format: int64 */
            postId?: number | string;
            website2?: null | string;
        };
        NotFoundInput: {
            ip: null | string;
            path: string;
            referer: null | string;
            userAgent: null | string;
        };
        PasswordRequest: {
            password: string;
        };
        PatternBlock: {
            data: null | components["schemas"]["JsonNode"];
            id?: string;
            type: string;
        };
        PatternDocument: {
            blocks: components["schemas"]["PatternBlock"][];
            /** Format: int32 */
            version: number;
        };
        PostDto: {
            author: null | components["schemas"]["AuthorDto"];
            /** Format: int64 */
            authorId: null | number;
            /** Format: int32 */
            commentCount: number;
            commentStatus: string;
            content: null | components["schemas"]["JsonNode"];
            /** Format: date-time */
            createdAt: string;
            excerpt: string;
            /** @description Dữ liệu bổ sung do plugin thêm qua filter api.post.response (vd "seo"). */
            extra: components["schemas"]["JsonObject"];
            featuredMedia: null | components["schemas"]["MediaDto"];
            /** Format: int64 */
            id: number;
            /** @description Đường dẫn công khai, vd "/hello-world". */
            link: string;
            /** @description Mã ngôn ngữ, vd "vi". */
            locale: string;
            /** Format: int32 */
            menuOrder: number;
            meta: components["schemas"]["JsonObject"];
            /** Format: int64 */
            parentId: null | number;
            /** @description Bài cần mật khẩu: nội dung chỉ có khi người đọc đã nhập đúng mật khẩu. */
            passwordProtected: boolean;
            /** Format: date-time */
            publishedAt: null | string;
            slug: string;
            status: string;
            /** @description Bài ghim / nổi bật. */
            sticky: boolean;
            template: null | string;
            terms: {
                [key: string]: components["schemas"]["TermDto"][];
            };
            title: string;
            /** Format: uuid */
            translationGroup: string;
            /** @description Các bản dịch khác của bài (theo mã ngôn ngữ). Public API chỉ trả bản đã đăng. */
            translations: components["schemas"]["TranslationRef"][];
            type: string;
            /** Format: date-time */
            updatedAt: string;
        };
        PublicPageOfAuthorDto: {
            items: components["schemas"]["AuthorDto"][];
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            total: number;
            /** Format: int32 */
            totalPages: number;
        };
        PublicPageOfMediaDto: {
            items: components["schemas"]["MediaDto"][];
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            total: number;
            /** Format: int32 */
            totalPages: number;
        };
        PublicPageOfPostDto: {
            items: components["schemas"]["PostDto"][];
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            total: number;
            /** Format: int32 */
            totalPages: number;
        };
        PublicPageOfTermDto: {
            items: components["schemas"]["TermDto"][];
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            total: number;
            /** Format: int32 */
            totalPages: number;
        };
        PublicTemplates: {
            parts: {
                [key: string]: unknown;
            };
            templates: {
                [key: string]: unknown;
            };
            theme: string;
        };
        RedirectResult: {
            location: string;
            /**
             * Format: int32
             * @default 301
             */
            statusCode: number;
        };
        RegisterInput: {
            displayName: null | string;
            email: null | string;
            extra?: null | {
                [key: string]: string;
            };
            password: null | string;
            userName: null | string;
        };
        ResetRequest: {
            password: string;
            token: string;
        };
        ResolveResult: {
            alternates: components["schemas"]["AlternateLink"][];
            author: null | components["schemas"]["AuthorDto"];
            basePath: string;
            isPreview: boolean;
            kind: string;
            locale: string;
            noIndex: boolean;
            /** Format: int32 */
            page: number;
            post: null | components["schemas"]["PostDto"];
            postType: null | string;
            posts: null | components["schemas"]["PostDto"][];
            query: {
                [key: string]: string;
            };
            redirect: null | components["schemas"]["RedirectResult"];
            route: null | components["schemas"]["RouteMatch"];
            search: null | string;
            /** Format: int32 */
            statusCode?: number;
            templates: string[];
            term: null | components["schemas"]["TermDto"];
            title: string;
            /** Format: int32 */
            total: number;
            /** Format: int32 */
            totalPages: number;
        };
        RevokedSessions: {
            /** Format: int32 */
            revoked: number;
        };
        RouteMatch: {
            name: string;
            owner: string;
            path: string;
            rest: string;
        };
        SessionDto: {
            current: boolean;
            /** Format: date-time */
            expiresAt: string;
            /** Format: uuid */
            id: string;
            ip: null | string;
            /** Format: date-time */
            lastActiveAt: string;
            /** Format: date-time */
            startedAt: string;
            userAgent: null | string;
        };
        /** @description Nút đăng nhập ngoài trả cho trang đăng nhập (CMS ≥ 1.20.0). Url đã kèm target. */
        SignInProviderInfo: {
            iconUrl: null | string;
            id: string;
            label: string;
            url: string;
        };
        SiteDto: {
            activePlugins: string[];
            activeTheme: string;
            dateFormat: string;
            defaultLocale: string;
            extra: components["schemas"]["JsonObject"];
            /**
             * @description Favicon (URL): biểu tượng quản trị viên đặt (Cài đặt › Chung), không có thì biểu tượng của theme (theme.json › icon, theme cha nếu theme con không khai);
             *     null = không có. Plugin đổi được qua filter "api.site".
             */
            icon: null | string;
            /** @description false = website yêu cầu máy tìm kiếm không index (robots.txt + meta noindex). */
            indexable: boolean;
            language: string;
            languages: components["schemas"]["LanguageDto"][];
            /** @description Ngôn ngữ của lần gọi API này. */
            locale: string;
            /** @description Logo website (URL ảnh) quản trị viên đặt ở Cài đặt › Chung; null = chưa đặt (theme tự dùng tên website). CMS ≥ 1.39. */
            logo: null | string;
            menuLocations: {
                [key: string]: number;
            };
            /** Format: int64 */
            pageForPosts: null | number;
            /** Format: int64 */
            pageOnFront: null | number;
            /** Format: int32 */
            postsPerPage: number;
            /** @description Website chưa qua màn hình cài đặt lần đầu. */
            setupRequired: boolean;
            showOnFront: string;
            tagline: string;
            themeSettings: components["schemas"]["JsonObject"];
            /** @description Preset kiểu dáng đã gộp (theme cha → theme → bản sửa của quản trị viên): colors, fontSizes, spacing, fonts. */
            themeStyles: components["schemas"]["JsonObject"];
            timezone: string;
            title: string;
            url: string;
        };
        /** @description Một URL trong sitemap (filter api.sitemap.response). Plugin có thể bỏ URL, thêm ảnh, đổi độ ưu tiên. */
        SitemapEntryDto: {
            /** @description Bản dịch: mã ngôn ngữ → đường dẫn. */
            alternates: {
                [key: string]: string;
            };
            changeFrequency: null | string;
            /** @description URL ảnh (ảnh đại diện + ảnh trong nội dung) — Google Images. */
            images: string[];
            /** Format: date-time */
            lastmod: null | string;
            loc: string;
            locale: string;
            /** Format: int64 */
            postId: null | number;
            /** Format: double */
            priority: null | number;
            /** Format: int64 */
            termId: null | number;
            /** @description post, page, custom post type, hoặc tên taxonomy (category, post_tag…). */
            type: string;
        };
        StatusTitleResult: {
            /** Format: int32 */
            status: number;
            title: string;
        };
        TermDto: {
            /** Format: int32 */
            count: number;
            description: string;
            /** @description Dữ liệu plugin thêm vào qua filter api.term.response (vd extra.seo). */
            extra: components["schemas"]["JsonObject"];
            /** Format: int64 */
            id: number;
            link: string;
            locale: string;
            meta: components["schemas"]["JsonObject"];
            name: string;
            /** Format: int64 */
            parentId: null | number;
            slug: string;
            taxonomy: string;
            /** Format: uuid */
            translationGroup: string;
        };
        TicketRequest: {
            /** @default true */
            remember?: boolean;
            ticket: string;
        };
        TitleResult: {
            title: string;
        };
        TransferStatus: {
            backupFile: null | string;
            downloadName: null | string;
            error: null | string;
            id: string;
            kind: string;
            /** Format: int32 */
            percent: number;
            phase: string;
            /** Format: date-time */
            startedAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        /** @description Tham chiếu tới một bản dịch. */
        TranslationRef: {
            /** Format: int64 */
            id: number;
            link: string;
            locale: string;
            status: string;
            title: string;
        };
        TwoFactorRecovery: {
            recoveryCodes: string[];
        };
        TwoFactorSetup: {
            otpAuthUri: string;
            secret: string;
        };
        TwoFactorStatus: {
            enabled: boolean;
            /** Format: int32 */
            recoveryCodesLeft: number;
        };
        TwoFactorVerifyRequest: {
            challenge: string;
            code: string;
            /** @default true */
            remember?: boolean;
        };
        UnlockRequest: {
            password: string;
        };
        UnlockResult: {
            token: string;
        };
        WidgetDto: {
            area: string;
            /** Format: int64 */
            id: number;
            locale: null | string;
            /** Format: int32 */
            order: number;
            settings: null | components["schemas"]["JsonNode"];
            title: string;
            type: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
