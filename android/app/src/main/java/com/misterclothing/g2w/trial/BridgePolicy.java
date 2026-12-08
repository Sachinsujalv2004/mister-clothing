package com.misterclothing.g2w.trial;

import java.net.URI;

final class BridgePolicy {
    static final String ORIGIN = "https://mister-clothing.vercel.app";
    static boolean trusted(String url, boolean mainFrame) {
        if (!mainFrame || url == null) return false;
        try {
            URI uri = URI.create(url);
            return "https".equals(uri.getScheme()) && "mister-clothing.vercel.app".equals(uri.getHost())
                    && (uri.getPort() == -1 || uri.getPort() == 443) && uri.getUserInfo() == null;
        } catch (IllegalArgumentException error) { return false; }
    }
}
