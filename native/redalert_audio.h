#ifndef REDALERT_AUDIO_H
#define REDALERT_AUDIO_H

#ifdef _WIN32
  #define RA_EXPORT __declspec(dllexport)
#else
  #define RA_EXPORT __attribute__((visibility("default")))
#endif

#ifdef __cplusplus
extern "C" {
#endif

typedef void* ra_player_handle;

RA_EXPORT ra_player_handle ra_create(void);
RA_EXPORT void ra_destroy(ra_player_handle handle);

RA_EXPORT int ra_play_file(ra_player_handle handle, const char* path, float volume);
RA_EXPORT int ra_stop(ra_player_handle handle);
RA_EXPORT int ra_set_master_volume(ra_player_handle handle, float volume);
RA_EXPORT int ra_is_playing(ra_player_handle handle);

RA_EXPORT const char* ra_get_last_error(ra_player_handle handle);

#ifdef __cplusplus
}
#endif

#endif