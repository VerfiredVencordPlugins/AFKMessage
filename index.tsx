/*
 * Vencord, a Discord client mod
 * Copyright (c) 2024 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { FluxDispatcher, UserStore } from "@webpack/common";

const MessageActions = findByPropsLazy("sendMessage", "receiveMessage");

// Son yanıt verilen kullanıcıları takip et (spam önleme)
const repliedUsers = new Map<string, number>();

const settings = definePluginSettings({
    afkEnabled: {
        type: OptionType.BOOLEAN,
        description: "AFK Modu",
        default: false
    },
    afkMessage: {
        type: OptionType.STRING,
        description: "AFK Mesajı",
        default: "Şu anda AFK'yım. Mesajını gördüğümde döneceğim! 💤"
    },
    replyToDMs: {
        type: OptionType.BOOLEAN,
        description: "DM'lere otomatik yanıt ver",
        default: true
    },
    replyToMentions: {
        type: OptionType.BOOLEAN,
        description: "Mention'lara otomatik yanıt ver",
        default: true
    },
    cooldown: {
        type: OptionType.SLIDER,
        description: "Aynı kişiye tekrar yanıt verme süresi (dakika)",
        default: 5,
        markers: [1, 5, 10, 15, 30, 60]
    }
});

export default definePlugin({
    name: "AFKMessage",
    description: "AFK modundayken sana mesaj yazanlara otomatik yanıt gönderir",
    authors: [{ name: "verfired", id: 1362177941882142923n }],

    settings,

    flux: {
        async MESSAGE_CREATE({ message }) {
            // AFK modu kapalıysa çık
            if (!settings.store.afkEnabled) return;

            const currentUser = UserStore.getCurrentUser();
            if (!currentUser) return;

            // Kendi mesajımızsa çık
            if (message.author.id === currentUser.id) return;

            // Bot mesajıysa çık
            if (message.author.bot) return;

            const isDM = !message.guild_id;
            const isMentioned = message.mentions?.some(m => m.id === currentUser.id);

            // DM veya mention kontrolü
            if (isDM && !settings.store.replyToDMs) return;
            if (!isDM && !isMentioned) return;
            if (!isDM && isMentioned && !settings.store.replyToMentions) return;

            // Cooldown kontrolü
            const lastReply = repliedUsers.get(message.author.id);
            const cooldownMs = settings.store.cooldown * 60 * 1000;

            if (lastReply && Date.now() - lastReply < cooldownMs) return;

            // Yanıt gönder
            try {
                await MessageActions.sendMessage(message.channel_id, {
                    content: settings.store.afkMessage,
                    invalidEmojis: [],
                    tts: false,
                    validNonShortcutEmojis: []
                });

                // Cooldown kaydet
                repliedUsers.set(message.author.id, Date.now());
            } catch (e) {
                console.error("[AFKMessage] Mesaj gönderilemedi:", e);
            }
        }
    },

    start() {
        // Eski cooldown kayıtlarını temizle
        repliedUsers.clear();
    },

    stop() {
        repliedUsers.clear();
    }
});
