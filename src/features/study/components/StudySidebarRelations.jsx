import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Box, Flex, Text, Badge, Spinner, IconButton } from "@chakra-ui/react";
import { FiBookOpen, FiRefreshCw } from "react-icons/fi";
import SpeakButton from "../../../shared/components/SpeakButton.jsx";
import { useVocabularyStore } from "../../../stores/useVocabularyStore.js";
import {
    parseWordRelations,
    getCachedTranslation,
    translateEnglishToVietnamese,
} from "../../../shared/utils/translateWord.js";

const RelationSection = ({
    title,
    symbol,
    palette,
    items,
    meanings,
    failedKeys,
    localDictionary,
    onRetry,
}) => {
    if (items.length === 0) return null;

    return (
        <Box>
            <Flex align="center" gap={1.5} mb={2.5}>
                <Badge colorPalette={palette} variant="subtle" fontSize="xs" px={2} py={0.5} borderRadius="md">
                    {symbol} {title} ({items.length})
                </Badge>
            </Flex>

            <Flex direction="column" gap={2}>
                {items.map((item) => {
                    const meaning =
                        item.embeddedMeaning ||
                        meanings[item.key] ||
                        getCachedTranslation(item.key, localDictionary);
                    const isLoading = !meaning && !failedKeys[item.key];

                    return (
                        <Box
                            key={item.key}
                            bg="bg.subtle"
                            borderRadius="xl"
                            px={3}
                            py={2.5}
                            borderWidth="1px"
                            borderColor="border.muted"
                        >
                            <Flex align="center" justify="space-between" gap={2}>
                                <Text
                                    fontSize="sm"
                                    fontWeight="bold"
                                    color={`${palette}.600`}
                                    _dark={{ color: `${palette}.300` }}
                                    wordBreak="break-word"
                                >
                                    {item.word}
                                </Text>
                                <SpeakButton text={item.word} size="xs" label={`Nghe ${item.word}`} />
                            </Flex>

                            {isLoading ? (
                                <Flex align="center" gap={1.5} mt={1}>
                                    <Spinner size="xs" color={`${palette}.500`} />
                                    <Text fontSize="xs" color="fg.subtle">
                                        Đang dịch nghĩa...
                                    </Text>
                                </Flex>
                            ) : meaning ? (
                                <Text fontSize="xs" color="fg.muted" mt={0.5} lineHeight="short">
                                    {meaning}
                                </Text>
                            ) : (
                                <Flex align="center" justify="space-between" mt={1}>
                                    <Text fontSize="xs" color="fg.subtle" fontStyle="italic">
                                        Chưa có nghĩa
                                    </Text>
                                    <IconButton
                                        size="xs"
                                        variant="ghost"
                                        aria-label={`Thử dịch lại ${item.word}`}
                                        title="Thử dịch lại"
                                        onClick={() => onRetry(item)}
                                    >
                                        <FiRefreshCw size={11} />
                                    </IconButton>
                                </Flex>
                            )}
                        </Box>
                    );
                })}
            </Flex>
        </Box>
    );
};

const StudySidebarRelations = ({ word, queue = [], currentIndex = 0 }) => {
    const storeWords = useVocabularyStore((s) => s.words);

    const localDictionary = useMemo(() => {
        const dict = new Map();
        const addEntry = (en, vi) => {
            const k = String(en || "").trim().toLowerCase();
            const v = String(vi || "").trim();
            if (k && v && !dict.has(k)) dict.set(k, v);
        };
        queue.forEach((c) => addEntry(c?.english, c?.vietnamese));
        storeWords.forEach((w) => addEntry(w?.english, w?.vietnamese));
        return dict;
    }, [queue, storeWords]);

    const synonyms = useMemo(() => parseWordRelations(word?.synonyms), [word?.synonyms]);
    const antonyms = useMemo(() => parseWordRelations(word?.antonyms), [word?.antonyms]);

    const [meanings, setMeanings] = useState({});
    const [failedKeys, setFailedKeys] = useState({});

    useEffect(() => {
        let cancelled = false;
        const allItems = [...synonyms, ...antonyms];
        const pending = allItems.filter(
            (item) =>
                !item.embeddedMeaning &&
                !getCachedTranslation(item.key, localDictionary)
        );

        if (pending.length > 0) {
            Promise.all(
                pending.map(async (item) => {
                    const translated = await translateEnglishToVietnamese(item.word, localDictionary);
                    if (cancelled) return;
                    if (translated) {
                        setMeanings((prev) => ({ ...prev, [item.key]: translated }));
                        setFailedKeys((prev) => {
                            if (!prev[item.key]) return prev;
                            const next = { ...prev };
                            delete next[item.key];
                            return next;
                        });
                    } else {
                        setFailedKeys((prev) => ({ ...prev, [item.key]: true }));
                    }
                })
            );
        }

        // Prefetch next card's relations quietly so transitioning feels instant
        const nextWord = queue[currentIndex + 1];
        if (nextWord) {
            const nextItems = [
                ...parseWordRelations(nextWord.synonyms),
                ...parseWordRelations(nextWord.antonyms),
            ];
            nextItems.forEach((item) => {
                if (!item.embeddedMeaning && !getCachedTranslation(item.key, localDictionary)) {
                    translateEnglishToVietnamese(item.word, localDictionary).catch(() => {});
                }
            });
        }

        return () => {
            cancelled = true;
        };
    }, [word?._id, synonyms, antonyms, queue, currentIndex, localDictionary]);

    const handleRetry = useCallback(
        async (item) => {
            setFailedKeys((prev) => {
                if (!prev[item.key]) return prev;
                const next = { ...prev };
                delete next[item.key];
                return next;
            });
            const translated = await translateEnglishToVietnamese(item.word, localDictionary);
            if (translated) {
                setMeanings((prev) => ({ ...prev, [item.key]: translated }));
            } else {
                setFailedKeys((prev) => ({ ...prev, [item.key]: true }));
            }
        },
        [localDictionary]
    );

    const hasAny = synonyms.length > 0 || antonyms.length > 0;

    return (
        <Box
            bg="bg.panel"
            borderRadius="2xl"
            p={5}
            borderWidth="1px"
            borderColor="border.subtle"
            shadow="sm"
            position={{ lg: "sticky" }}
            top={{ lg: "24px" }}
        >
            <Flex align="center" gap={2} mb={4} color="fg.subtle">
                <FiBookOpen size={15} />
                <Text fontWeight="bold" fontSize="xs" textTransform="uppercase" letterSpacing="wider">
                    Từ liên quan
                </Text>
            </Flex>

            {hasAny ? (
                <Flex direction="column" gap={4}>
                    <RelationSection
                        title="Đồng nghĩa"
                        symbol="≈"
                        palette="teal"
                        items={synonyms}
                        meanings={meanings}
                        failedKeys={failedKeys}
                        localDictionary={localDictionary}
                        onRetry={handleRetry}
                    />
                    <RelationSection
                        title="Trái nghĩa"
                        symbol="≠"
                        palette="pink"
                        items={antonyms}
                        meanings={meanings}
                        failedKeys={failedKeys}
                        localDictionary={localDictionary}
                        onRetry={handleRetry}
                    />
                </Flex>
            ) : (
                <Box
                    bg="bg.subtle"
                    borderRadius="xl"
                    p={4}
                    textAlign="center"
                    borderWidth="1px"
                    borderStyle="dashed"
                    borderColor="border.muted"
                >
                    <Text fontSize="xs" color="fg.subtle">
                        Từ này chưa có từ đồng nghĩa hoặc trái nghĩa.
                    </Text>
                </Box>
            )}
        </Box>
    );
};

export default StudySidebarRelations;
