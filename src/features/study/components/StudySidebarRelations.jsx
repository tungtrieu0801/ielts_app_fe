import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Box, Flex, Text, Badge, Spinner, IconButton } from "@chakra-ui/react";
import { FiBookOpen, FiRefreshCw } from "react-icons/fi";
import SpeakButton from "../../../shared/components/SpeakButton.jsx";
import { speak } from "../../../shared/utils/speech.js";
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
    startIndex,
    activeIndex,
    onSelectIndex,
    itemRefs,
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
                {items.map((item, idx) => {
                    const flatIdx = startIndex + idx;
                    const isHighlighted = flatIdx === activeIndex;
                    const meaning =
                        item.embeddedMeaning ||
                        meanings[item.key] ||
                        getCachedTranslation(item.key, localDictionary);
                    const isLoading = !meaning && !failedKeys[item.key];

                    return (
                        <Box
                            key={item.key}
                            ref={(el) => {
                                if (el) itemRefs.current[flatIdx] = el;
                                else delete itemRefs.current[flatIdx];
                            }}
                            onClick={() => {
                                onSelectIndex(flatIdx);
                                speak(item.word);
                            }}
                            cursor="pointer"
                            bg={isHighlighted ? (palette === "teal" ? "teal.50" : "pink.50") : "bg.subtle"}
                            _dark={{
                                bg: isHighlighted
                                    ? (palette === "teal" ? "teal.900/40" : "pink.900/40")
                                    : "bg.subtle",
                            }}
                            borderRadius="xl"
                            px={3}
                            py={2.5}
                            borderWidth={isHighlighted ? "2px" : "1px"}
                            borderColor={isHighlighted ? `${palette}.500` : "border.muted"}
                            boxShadow={isHighlighted ? "sm" : "none"}
                            transition="all 0.15s ease"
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
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onRetry(item);
                                        }}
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
    const allItems = useMemo(() => [...synonyms, ...antonyms], [synonyms, antonyms]);

    const cardKey = word?.cardId || word?._id || "";
    const [selection, setSelection] = useState({ cardKey: "", index: 0 });
    const activeIndex =
        allItems.length === 0
            ? -1
            : selection.cardKey === cardKey
                ? Math.min(selection.index, allItems.length - 1)
                : 0;

    const itemRefs = useRef({});
    const allItemsRef = useRef(allItems);
    const activeIndexRef = useRef(activeIndex);
    const cardKeyRef = useRef(cardKey);

    useEffect(() => {
        allItemsRef.current = allItems;
        activeIndexRef.current = activeIndex;
        cardKeyRef.current = cardKey;
    }, [allItems, activeIndex, cardKey]);

    const [meanings, setMeanings] = useState({});
    const [failedKeys, setFailedKeys] = useState({});

    // Alt + ArrowUp / ArrowDown to move highlight, Alt + Enter to pronounce highlighted item
    useEffect(() => {
        const handleKeyDown = (e) => {
            const items = allItemsRef.current;
            if (!e.altKey) return;

            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                if (items.length === 0) return;
                e.preventDefault();
                e.stopPropagation();
                const current = activeIndexRef.current < 0 ? 0 : activeIndexRef.current;
                const nextIdx =
                    e.key === "ArrowDown"
                        ? (current + 1) % items.length
                        : (current - 1 + items.length) % items.length;
                setSelection({ cardKey: cardKeyRef.current, index: nextIdx });
                itemRefs.current[nextIdx]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                return;
            }

            if (e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter") {
                if (items.length === 0) return;
                e.preventDefault();
                e.stopPropagation();
                const idx = activeIndexRef.current >= 0 ? activeIndexRef.current : 0;
                const target = items[idx];
                if (target?.word) {
                    speak(target.word);
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown, true);
        return () => window.removeEventListener("keydown", handleKeyDown, true);
    }, []);

    useEffect(() => {
        let cancelled = false;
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
    }, [word?._id, allItems, queue, currentIndex, localDictionary]);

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

    const hasAny = allItems.length > 0;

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
            <Flex align="center" justify="space-between" gap={2} mb={4}>
                <Flex align="center" gap={2} color="fg.subtle">
                    <FiBookOpen size={15} />
                    <Text fontWeight="bold" fontSize="xs" textTransform="uppercase" letterSpacing="wider">
                        Từ liên quan
                    </Text>
                </Flex>
                {hasAny && (
                    <Text fontSize="10px" color="fg.subtle">
                        Alt+↑/↓ · Alt+Enter
                    </Text>
                )}
            </Flex>

            {hasAny ? (
                <Flex direction="column" gap={4}>
                    <RelationSection
                        title="Đồng nghĩa"
                        symbol="≈"
                        palette="teal"
                        items={synonyms}
                        startIndex={0}
                        activeIndex={activeIndex}
                        onSelectIndex={(idx) => setSelection({ cardKey, index: idx })}
                        itemRefs={itemRefs}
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
                        startIndex={synonyms.length}
                        activeIndex={activeIndex}
                        onSelectIndex={(idx) => setSelection({ cardKey, index: idx })}
                        itemRefs={itemRefs}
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
