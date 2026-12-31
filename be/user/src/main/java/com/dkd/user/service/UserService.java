package com.dkd.user.service;

import com.dkd.clients.document.DocumentClient;
import com.dkd.clients.document.DocumentResponse;
import com.dkd.user.dto.*;
import com.dkd.user.entity.User;
import com.dkd.user.repo.UserRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Base64;
import java.util.List;

@RequiredArgsConstructor
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
@Service
public class UserService {

    UserRepository userRepository;
    PasswordEncoder passwordEncoder;
    DocumentClient documentClient;

    public void createUser(UserRequest request) {
        if(userRepository.existsByUsername(request.getUsername())){
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username đã tồn tại");
        }

        User user = User.builder()
                .fullname(request.getFullname())
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .build();

        userRepository.save(user);
    }


    public List<DocumentResponse> getOcrHistory(String userId) {
        return documentClient.getOcrHistory(userId);
    }

    public UserResponse getUserById(String userId) {
        User user = userRepository.findById(userId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "User is not exited!"));

        return UserResponse.builder()
                .fullname(user.getFullname())
                .username(user.getUsername())
                .avatar(user.getAvatar())
                .build();
    }

    public void updateUserName(String userId, UserUpdateNameRequest request) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User is not exited"));

        user.setFullname(request.getFullName());

        userRepository.saveAndFlush(user);
    }

    public void updateUserAvatar(String userId, AvatarUpdateRequest request) throws IOException {
        User user = userRepository.findById(userId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "User is not existed!"));

        byte[] fileData = request.getAvtFile().getBytes();
        String base64Image = Base64.getEncoder().encodeToString(fileData);
        user.setAvatar(base64Image);

        userRepository.saveAndFlush(user);
    }

    public AvatarResponse getUserAvt(String userId) {
        User user = userRepository.findById(userId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "User is not existed!"));

        return AvatarResponse.builder().avatar(user.getAvatar()).build();
    }

    public void updatePassword(String userId, UpdatePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User không tồn tại!"));

        boolean isValid = passwordEncoder.matches(request.getOldPassword(), user.getPassword());

        if(!isValid){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu không đúng!");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));

        userRepository.saveAndFlush(user);

    }
}
