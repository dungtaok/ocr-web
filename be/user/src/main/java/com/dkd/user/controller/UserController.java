package com.dkd.user.controller;

import com.dkd.clients.document.DocumentResponse;
import com.dkd.user.dto.*;
import com.dkd.user.service.UserService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
@CrossOrigin(origins = "*")
public class UserController {

    UserService userService;
    RestTemplate restTemplate;

    @PostMapping
    void createUser(@RequestBody UserRequest request){
        userService.createUser(request);
    }

    @GetMapping("/{userId}")
    UserResponse getUserById(@PathVariable("userId") String userId){
        return userService.getUserById(userId);
    }

    @GetMapping("/personal/{userId}")
    List<DocumentResponse> getOcrHistory(@PathVariable("userId") String userId){
        return userService.getOcrHistory(userId);
    }

    @PostMapping("/{userId}")
    void updateUserName(@PathVariable("userId") String userId, @RequestBody UserUpdateNameRequest request){
        userService.updateUserName(userId, request);
    }

    @PostMapping("/avatar/{userId}")
    void updateUserAvatar(@PathVariable("userId") String userId, @ModelAttribute AvatarUpdateRequest request) throws IOException {
        userService.updateUserAvatar(userId, request);
    }

    @GetMapping("/avatar/{userId}")
    AvatarResponse getUserAvt(@PathVariable("userId") String userId){
        return userService.getUserAvt(userId);
    }

    @PostMapping("/change-password/{userId}")
    void updatePassword(@PathVariable("userId") String userId, @RequestBody UpdatePasswordRequest request){
        userService.updatePassword(userId, request);
    }
}
