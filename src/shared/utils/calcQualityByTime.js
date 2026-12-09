export const DEFAULT_TIME_THRESHOLDS = {
    easyMaxSeconds: 8,
    goodMaxSeconds: 15,
    hardMaxSeconds: 18,
};

/**
 * Tính quality SRS dựa trên tính đúng/sai và thời gian trả lời.
 * Dùng cho các chế độ gõ: ReadType, ListenType, FillInBlank.
 *
 * Mặc định:
 *  Sai                  → AGAIN
 *  Đúng, ≤ 8s           → EASY   (+2 level)
 *  Đúng, 8–15s          → GOOD   (+1 level)
 *  Đúng, 15–18s         → HARD   (giữ level)
 *  Đúng, > 18s          → AGAIN  (nhớ quá lâu tương đương không nhớ)
 *
 * @param {boolean} isCorrect   - Người dùng trả lời đúng hay sai
 * @param {number}  elapsedMs   - Thời gian từ lúc từ xuất hiện tới khi submit (ms)
 * @param {object}  thresholds  - Ngưỡng thời gian cấu hình theo từng user
 * @returns {"AGAIN"|"HARD"|"GOOD"|"EASY"}
 */
export const calcQualityByTime = (isCorrect, elapsedMs, thresholds = DEFAULT_TIME_THRESHOLDS) => {
    if (!isCorrect) return "AGAIN";

    const easyMax = Number(thresholds?.easyMaxSeconds) || DEFAULT_TIME_THRESHOLDS.easyMaxSeconds;
    const goodMax = Number(thresholds?.goodMaxSeconds) || DEFAULT_TIME_THRESHOLDS.goodMaxSeconds;
    const hardMax = Number(thresholds?.hardMaxSeconds) || DEFAULT_TIME_THRESHOLDS.hardMaxSeconds;

    const seconds = elapsedMs / 1000;

    if (seconds <= easyMax) return "EASY";
    if (seconds <= goodMax) return "GOOD";
    if (seconds <= hardMax) return "HARD";
    return "AGAIN";
};
