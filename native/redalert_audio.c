#define MINIAUDIO_IMPLEMENTATION
#include "./miniaudio.h"
#include "./redalert_audio.h"

#include <stdlib.h>
#include <string.h>
#include <stdio.h>

typedef struct ra_player {
    ma_engine engine;
    ma_sound sound;
    int sound_initialized;
    float master_volume;
    char last_error[512];
} ra_player;

static void ra_set_error(ra_player* p, const char* msg) {
    if (!p) return;
    if (!msg) msg = "unknown error";
    strncpy(p->last_error, msg, sizeof(p->last_error) - 1);
    p->last_error[sizeof(p->last_error) - 1] = '\0';
}

static void ra_set_error_result(ra_player* p, const char* prefix, ma_result result) {
    char buf[512];
    snprintf(buf, sizeof(buf), "%s (ma_result=%d)", prefix ? prefix : "audio error", (int)result);
    ra_set_error(p, buf);
}

static float ra_clamp_volume(float v) {
    if (v < 0.0f) return 0.0f;
    if (v > 1.0f) return 1.0f;
    return v;
}

RA_EXPORT ra_player_handle ra_create(void) {
    ma_result result;
    ma_engine_config config = ma_engine_config_init();

    ra_player* p = (ra_player*)calloc(1, sizeof(ra_player));
    if (!p) return NULL;

    p->master_volume = 1.0f;
    p->last_error[0] = '\0';
    p->sound_initialized = 0;

    result = ma_engine_init(&config, &p->engine);
    if (result != MA_SUCCESS) {
        ra_set_error_result(p, "ma_engine_init failed", result);
        free(p);
        return NULL;
    }

    ma_engine_set_volume(&p->engine, p->master_volume);
    return (ra_player_handle)p;
}

RA_EXPORT void ra_destroy(ra_player_handle handle) {
    ra_player* p = (ra_player*)handle;
    if (!p) return;

    if (p->sound_initialized) {
        ma_sound_stop(&p->sound);
        ma_sound_uninit(&p->sound);
        p->sound_initialized = 0;
    }

    ma_engine_uninit(&p->engine);
    free(p);
}

RA_EXPORT int ra_stop(ra_player_handle handle) {
    ra_player* p = (ra_player*)handle;
    if (!p) return -1;

    if (p->sound_initialized) {
        ma_sound_stop(&p->sound);
        ma_sound_uninit(&p->sound);
        p->sound_initialized = 0;
    }

    p->last_error[0] = '\0';
    return 0;
}

RA_EXPORT int ra_set_master_volume(ra_player_handle handle, float volume) {
    ra_player* p = (ra_player*)handle;
    if (!p) return -1;

    p->master_volume = ra_clamp_volume(volume);
    ma_engine_set_volume(&p->engine, p->master_volume);
    p->last_error[0] = '\0';
    return 0;
}

RA_EXPORT int ra_play_file(ra_player_handle handle, const char* path, float volume) {
    ra_player* p = (ra_player*)handle;
    ma_result result;

    if (!p) return -1;
    if (!path || !path[0]) {
        ra_set_error(p, "path is empty");
        return -2;
    }

    if (p->sound_initialized) {
        ma_sound_stop(&p->sound);
        ma_sound_uninit(&p->sound);
        p->sound_initialized = 0;
    }

    result = ma_sound_init_from_file(&p->engine, path, 0, NULL, NULL, &p->sound);
    if (result != MA_SUCCESS) {
        ra_set_error_result(p, "ma_sound_init_from_file failed", result);
        return -3;
    }

    p->sound_initialized = 1;
    ma_sound_set_volume(&p->sound, ra_clamp_volume(volume));

    result = ma_sound_start(&p->sound);
    if (result != MA_SUCCESS) {
        ra_set_error_result(p, "ma_sound_start failed", result);
        ma_sound_uninit(&p->sound);
        p->sound_initialized = 0;
        return -4;
    }

    p->last_error[0] = '\0';
    return 0;
}

RA_EXPORT int ra_is_playing(ra_player_handle handle) {
    ra_player* p = (ra_player*)handle;
    if (!p) return 0;
    if (!p->sound_initialized) return 0;

    if (!ma_sound_is_playing(&p->sound)) {
        ma_sound_uninit(&p->sound);
        p->sound_initialized = 0;
        return 0;
    }

    return 1;
}

RA_EXPORT const char* ra_get_last_error(ra_player_handle handle) {
    ra_player* p = (ra_player*)handle;
    if (!p) return "player handle is null";
    return p->last_error;
}