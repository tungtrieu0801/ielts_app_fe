import React from "react";
import { Box, Flex, Text, Kbd, Badge, IconButton } from "@chakra-ui/react";
import { FiCommand, FiEyeOff } from "react-icons/fi";

const RELATION_SHORTCUTS = [
    { divider: true },
    { desc: "Chọn từ đồng/trái nghĩa", keys: ["Alt", "↑ / ↓"] },
    { desc: "Phát âm từ đang chọn", keys: ["Alt", "Enter"] },
];

const MODE_SHORTCUTS = {
    flashcard: {
        label: "Flashcard",
        color: "purple",
        items: [
            { desc: "Lật thẻ", keys: ["Space"] },
            { desc: "Nghe từ chính (mặt trước)", keys: ["1"] },
            { desc: "Nghe ví dụ (mặt trước)", keys: ["2"] },
            { desc: "Đánh giá (sau lật)", keys: ["1–4"] },
            ...RELATION_SHORTCUTS,
        ],
    },
    fill: {
        label: "Fill-in",
        color: "orange",
        items: [
            { desc: "Nghe từ chính", keys: ["1"] },
            { desc: "Nghe câu ví dụ", keys: ["2"] },
            { desc: "Kiểm tra (Input) / Tiếp", keys: ["Enter"] },
            { desc: "Từ tiếp theo (đã nộp)", keys: ["Space"] },
            ...RELATION_SHORTCUTS,
        ],
    },
    listen: {
        label: "Nghe gõ",
        color: "green",
        items: [
            { desc: "Nghe từ chính", keys: ["1"] },
            { desc: "Nghe câu ví dụ", keys: ["2"] },
            { desc: "Gợi ý chữ cái", keys: ["Ctrl", "Space"] },
            { desc: "Kiểm tra (Input) / Tiếp", keys: ["Enter"] },
            ...RELATION_SHORTCUTS,
        ],
    },
    read: {
        label: "Đọc gõ",
        color: "blue",
        items: [
            { desc: "Nghe từ chính", keys: ["1"] },
            { desc: "Nghe câu ví dụ", keys: ["2"] },
            { desc: "Gợi ý chữ cái", keys: ["Ctrl", "Space"] },
            { desc: "Kiểm tra (Input) / Tiếp", keys: ["Enter"] },
            ...RELATION_SHORTCUTS,
        ],
    },
    sentence: {
        label: "Đặt câu",
        color: "teal",
        items: [
            { desc: "Kiểm tra / Từ tiếp theo", keys: ["Ctrl", "Enter"] },
            { desc: "Nghe từ chính (ngoài ô nhập)", keys: ["1"] },
            { desc: "Nghe câu ví dụ (ngoài ô nhập)", keys: ["2"] },
            ...RELATION_SHORTCUTS,
        ],
    },
};

const StudySidebarShortcuts = ({ mode = "flashcard", onHide }) => {
    const config = MODE_SHORTCUTS[mode] || MODE_SHORTCUTS.flashcard;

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
                    <FiCommand size={15} />
                    <Text fontWeight="bold" fontSize="xs" textTransform="uppercase" letterSpacing="wider">
                        Phím tắt
                    </Text>
                </Flex>
                <Flex align="center" gap={1.5}>
                    <Badge colorPalette={config.color} variant="subtle" size="sm" borderRadius="md">
                        {config.label}
                    </Badge>
                    {onHide && (
                        <IconButton
                            size="2xs"
                            variant="ghost"
                            aria-label="Ẩn bảng phím tắt"
                            title="Ẩn phím tắt"
                            color="fg.muted"
                            onClick={onHide}
                            borderRadius="md"
                        >
                            <FiEyeOff size={13} />
                        </IconButton>
                    )}
                </Flex>
            </Flex>

            <Flex direction="column" gap={3}>
                {config.items.map((item, idx) => {
                    if (item.divider) {
                        return (
                            <Box
                                key={`div-${idx}`}
                                borderBottom="1px dashed"
                                borderColor="border.subtle"
                                my={0.5}
                            />
                        );
                    }

                    return (
                        <Flex key={item.desc} justify="space-between" align="center" gap={2}>
                            <Text fontSize="xs" color="fg.muted" fontWeight="medium">
                                {item.desc}
                            </Text>
                            <Flex align="center" gap={1} flexShrink={0}>
                                {item.keys.map((keyLabel, kIdx) => (
                                    <React.Fragment key={keyLabel}>
                                        {kIdx > 0 && (
                                            <Text fontSize="10px" color="fg.subtle" fontWeight="bold">
                                                +
                                            </Text>
                                        )}
                                        <Kbd size="sm" variant="subtle">
                                            {keyLabel}
                                        </Kbd>
                                    </React.Fragment>
                                ))}
                            </Flex>
                        </Flex>
                    );
                })}
            </Flex>
        </Box>
    );
};

export default StudySidebarShortcuts;
